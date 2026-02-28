require('dotenv').config();
require('express-async-errors');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const axios = require('axios');
const path = require('path');

const authRouter = require('./routes/auth');
const screenshotRoutes = require('./routes/screenshotRoutes');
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

// Add this middleware to serve files from the temp directory
app.use('/screenshots', express.static(path.join(__dirname, '../frontend/temp')));

app.get('/', (req, res) => {
  res.send('FSD 5');
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/screenshots', screenshotRoutes);
app.use('/api/auth', authRouter);
app.use('/api/books', booksRouter);
app.use('/api/library', libraryRouter);
app.use('/api/chat', chatRouter);

// YouTube Search Helper
async function searchYouTube(keywords) {
  const response = await axios.get('https://www.googleapis.com/youtube/v3/search', {
    params: {
      part: 'snippet',
      maxResults: 5,
      q: keywords.join(' '),
      key: process.env.YOUTUBE_API_KEY,
      type: 'video',
      relevanceLanguage: 'en'
    }
  });
  return response.data.items.map(item => ({
    title: item.snippet.title,
    url: `https://youtube.com/watch?v=${item.id.videoId}`,
    channel: item.snippet.channelTitle
  }));
}

async function searchArticles(keywords) {
  try {
    const response = await axios.get('https://www.googleapis.com/customsearch/v1', {
      params: {
        q: keywords.join(' '),
        cx: process.env.GOOGLE_CSE_ID,
        key: process.env.GOOGLE_API_KEY,
        num: 5,
        siteSearch: '*.edu',
        siteSearchFilter: 'i',
        dateRestrict: 'm6' // Last 6 months
      }
    });

    console.log('Full API Response:', JSON.stringify(response.data, null, 2));
    
    return response.data.items?.map(item => ({
      title: item.title,
      url: item.link,
      snippet: item.snippet
    })) || [];
    
  } catch (error) {
    console.error('CSE Error Details:', error.response?.data || error.message);
    return [];
  }
}

// Main API Endpoint
app.get('/search', async (req, res) => {
  try {
    console.log("hii")
    const keywords = req.query.keywords.split(',');
    console.log(keywords)
    // const [ articles] = await Promise.all([
    const [videos, articles] = await Promise.all([
      searchYouTube(keywords),
      searchArticles(keywords)
    ]);
    console.log(videos)
    console.log(articles)

    
    res.json({articles , videos});
    
  } catch (error) {
    res.status(500).json({ error: 'Search failed' });
  }
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// error handling middleware
app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

const port = process.env.PORT || 8000;

const start = async () => {
  try {
    // Initialize ChromaDB (non-fatal — retries lazily on first use)
    try {
      await initChroma();
      console.log('✅ ChromaDB connected');
    } catch (chromaErr) {
      console.warn('⚠️  ChromaDB unavailable at startup (will retry on first use):', chromaErr.message);
    }

    // Connect to MongoDB
    await connectDB(process.env.MONGO_URI);
    console.log('✅ MongoDB connected');

    app.listen(port, () => {
      console.log(`🚀 Server running on http://localhost:${port}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

start();
