require('dotenv').config();
require('express-async-errors');

// 🔧 DEVELOPMENT ONLY: Disable SSL certificate verification for development
// Remove this in production!
if (process.env.NODE_ENV !== 'production') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

const fs = require('fs');
const authRouter = require('./routes/auth');
const screenshotRoutes = require('./routes/screenshotRoutes');
const elevenLabsRoutes = require('./routes/elevenLabsRoutes');
const vapiAssistantRoutes = require('./routes/vapiAssistantRoutes');
const workflowRoutes = require('./routes/workflowRoutes');
const therapyRoutes = require('./routes/therapyRoutes');
const videoRoutes = require('./routes/videoRoutes');

// extra security packages
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const axios = require('axios');
const path = require('path');
const booksRouter = require('./routes/books');
const libraryRouter = require('./routes/library');
const chatRouter = require('./routes/chat');

const connectDB = require('./db/connect');
const { initChroma } = require('./services/vectorstore.js');

const notFoundMiddleware = require('./middleware/not-found');
const errorHandlerMiddleware = require('./middleware/error-handler');

const app = express();

// middleware
app.use(express.json());
app.use(cors());
app.use(morgan('dev'));

// Ensure uploads directories exist
const uploadsAudioDir = path.join(__dirname, '../uploads/audio');
const uploadsVideoDir = path.join(__dirname, '../uploads/video');
const uploadsTempDir = path.join(__dirname, '../uploads/temp');
if (!fs.existsSync(uploadsAudioDir)) {
  fs.mkdirSync(uploadsAudioDir, { recursive: true });
}
if (!fs.existsSync(uploadsVideoDir)) {
  fs.mkdirSync(uploadsVideoDir, { recursive: true });
}
if (!fs.existsSync(uploadsTempDir)) {
  fs.mkdirSync(uploadsTempDir, { recursive: true });
}

// Add this middleware to serve files from the temp directory
app.use('/screenshots', express.static(path.join(__dirname, '../frontend/temp')));
// Serve uploaded audio files statically
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/', (req, res) => {
  res.send('FSD 5');
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/video', videoRoutes);
app.use('/api/screenshots', screenshotRoutes);
app.use('/api/auth', authRouter);
app.use('/api/books', booksRouter);
app.use('/api/library', libraryRouter);
app.use('/api/chat', chatRouter);
app.use('/api/elevenlabs', elevenLabsRoutes);
app.use('/api/vapi', vapiAssistantRoutes);
app.use('/api/workflow', workflowRoutes);
app.use('/api/therapy', therapyRoutes);

// YouTube Search Helper
async function searchYouTube(keywords) {
  try {
    if (!process.env.YOUTUBE_API_KEY) {
      console.warn('⚠️ YOUTUBE_API_KEY not set - YouTube search disabled');
      return [];
    }

    const response = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        part: 'snippet',
        maxResults: 5,
        q: keywords.join(' '),
        key: process.env.YOUTUBE_API_KEY,
        type: 'video',
        relevanceLanguage: 'en'
      },
      timeout: 10000
    });
    return response.data.items.map(item => ({
      title: item.snippet.title,
      url: `https://youtube.com/watch?v=${item.id.videoId}`,
      channel: item.snippet.channelTitle
    }));
  } catch (error) {
    console.error('❌ YouTube search error:', error.message);
    return [];
  }
}

async function searchArticles(keywords) {
  try {
    if (!process.env.GOOGLE_CSE_ID || !process.env.GOOGLE_API_KEY) {
      console.warn('⚠️ GOOGLE_CSE_ID or GOOGLE_API_KEY not set - Article search disabled');
      return [];
    }

    const response = await axios.get('https://www.googleapis.com/customsearch/v1', {
      params: {
        q: keywords.join(' '),
        cx: process.env.GOOGLE_CSE_ID,
        key: process.env.GOOGLE_API_KEY,
        num: 5,
        siteSearch: '*.edu',
        siteSearchFilter: 'i',
        dateRestrict: 'm6'
      },
      timeout: 10000
    });
    
    return response.data.items?.map(item => ({
      title: item.title,
      url: item.link,
      snippet: item.snippet
    })) || [];
  } catch (error) {
    console.error('❌ Article search error:', error.response?.data?.error?.message || error.message);
    return [];
  }
}

// Main API Endpoint
app.get('/search', async (req, res) => {
  try {
    const keywords = req.query.keywords?.split(',').filter(k => k.trim());
    
    if (!keywords || keywords.length === 0) {
      return res.status(400).json({ 
        error: 'keywords query parameter is required',
        example: '/search?keywords=javascript,web'
      });
    }

    console.log('🔍 Searching for keywords:', keywords);
    
    const [videos, articles] = await Promise.all([
      searchYouTube(keywords),
      searchArticles(keywords)
    ]);

    res.json({
      success: true,
      videos,
      articles,
      count: { videos: videos.length, articles: articles.length }
    });
  } catch (error) {
    console.error('❌ Search endpoint error:', error.message);
    res.status(500).json({ 
      success: false,
      error: 'Search failed',
      message: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message
    });
  }
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('🚨 Unhandled error:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  const statusCode = err.statusCode || err.status || 500;
  const message = process.env.NODE_ENV === 'production' 
    ? 'Internal server error' 
    : err.message;

  res.status(statusCode).json({ 
    success: false,
    error: message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

// error handling middleware
app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

const port = process.env.PORT || 3001;

// Retry helper for critical connections
async function retryAsync(fn, retries = 3, delay = 2000, label = 'Operation') {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error) {
      console.warn(`⚠️ ${label} attempt ${i + 1}/${retries} failed:`, error.message);
      if (i < retries - 1) {
        console.log(`⏳ Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        throw error;
      }
    }
  }
}

const start = async () => {
  try {
    console.log('🚀 Starting server...');
    console.log('📋 Environment:', process.env.NODE_ENV || 'development');
    console.log('🔌 Port:', port);

    // Initialize ChromaDB with retry (non-fatal)
    try {
      await retryAsync(
        () => initChroma(),
        2,
        1000,
        'ChromaDB initialization'
      );
      console.log('✅ ChromaDB connected');
    } catch (chromaErr) {
      console.warn('⚠️ ChromaDB unavailable (will retry on first use):', chromaErr.message);
    }

    // Connect to MongoDB with retry (critical)
    try {
      if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI environment variable not set');
      }
      await retryAsync(
        () => connectDB(process.env.MONGO_URI),
        3,
        2000,
        'MongoDB connection'
      );
      console.log('✅ MongoDB connected');
    } catch (mongoErr) {
      console.error('❌ MongoDB connection failed:', mongoErr.message);
      console.error('⚠️ Server will start but database features will not work');
      // Don't exit - continue anyway for API/local features
    }

    // Start Express server
    const server = app.listen(port, () => {
      console.log('🚀 Server running on http://localhost:' + port);
      console.log('📚 API Routes:');
      console.log('  GET  /health - Health check');
      console.log('  GET  /search?keywords=topic1,topic2 - Search videos & articles');
      console.log('  POST /api/* - Various API endpoints');
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('📍 SIGTERM received - shutting down gracefully...');
      server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

start();
