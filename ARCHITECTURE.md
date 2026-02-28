# EduBot Architecture Overview

A comprehensive educational platform with video learning, quizzes, and AI-powered tutoring. The application uses three main layers: Frontend (Next.js), Node.js Backend, and Python Backend.

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      FRONTEND (Next.js 15)                      │
│  - React components with TailwindCSS + Radix UI                │
│  - Redux for state management                                   │
│  - Real-time chat with pinecone vector DB integration          │
└────────────┬──────────────────────────────────────────────────┘
             │
             ├──────────────────────────────────────────────────┐
             │                                                    │
    ┌────────▼────────────────────┐          ┌──────────────────▼────────┐
    │   NODE.JS BACKEND (Port 3001)│ ◄────► │ PYTHON BACKEND (Port 5001) │
    │  - Express Server            │          │ - Flask Server              │
    │  - Auth (JWT, MongoDB)       │          │ - AI/ML Features            │
    │  - Screenshot Capture        │          │ - YouTube Integration       │
    │  - Resource Search (Google)  │          │ - Quiz Generation           │
    └──────────────────────────────┘          └────────────────────────────┘
             │                                          │
             │                                          │
    ┌────────▼────────────┐        ┌──────────────────▼──────────┐
    │   MONGODB           │        │  EXTERNAL SERVICES          │
    │   (User DB)         │        │  - YouTube API              │
    │                     │        │  - Google APIs              │
    │   PINECONE          │        │  - GROQ API                 │
    │   (Vector DB)       │        │  - Google Generative AI     │
    └─────────────────────┘        │  - Hugging Face             │
                                   └─────────────────────────────┘
```

---

## 📱 FRONTEND LAYER (Next.js 15)

### **Structure**
```
frontend/
├── src/app/                          # Next.js app directory
│   ├── page.js                       # Home page
│   ├── login/page.jsx                # Authentication
│   ├── register/page.jsx             # User registration
│   ├── test/page.jsx                 # Main learning dashboard
│   ├── test/quiz/                    # Quiz interface
│   ├── test/viva/                    # Viva practice
│   └── api/chat/route.js             # Internal API route (chat with Pinecone)
├── components/                       # React components
│   ├── playback-app.jsx              # Main interactive component (1700+ lines)
│   ├── quiz-modal.jsx                # Quiz selection modal
│   ├── screenshot-viewer.jsx         # View screenshots from videos
│   └── ui/                           # UI components (Radix + Tailwind)
├── lib/
│   ├── pinecone-client.js            # Pinecone vector DB connection
│   ├── ai.js                         # Gemini AI initialization
│   └── utils.js                      # Utility functions
├── redux/                            # State management
│   ├── store.js                      # Redux store
│   └── slices/
│       ├── videoSlice.js             # Video player state
│       ├── courseSlice.js            # Course state
│       ├── transcriptSlice.js        # Transcript state
│       └── qaSlice.js                # Q&A state
└── utils/
    └── auth.jsx                      # Auth utility functions
```

### **Key Dependencies**
```json
{
  "@ai-sdk/openai": "^1.1.15",        // OpenAI SDK
  "@google/generative-ai": "^0.22.0", // Gemini API
  "@langchain/core": "^0.3.42",       // LangChain integration
  "@pinecone-database/pinecone": "^5.1.0", // Pinecone client
  "@reduxjs/toolkit": "^2.6.0",       // Redux state management
  "axios": "^1.8.1",                  // HTTP client
  "next": "15.2.0",                   // Next.js framework
  "react": "^19.0.0",                 // React
  "puppeteer": "^24.3.0"              // Browser automation
}
```

### **Main Features**
#### 1. **Authentication System**
- Location: `utils/auth.jsx`
- **Login Flow**: Email + Password → Node Backend (`/api/auth/login`) → JWT Token stored in localStorage
- **Register Flow**: Name + Email + Password → Node Backend (`/api/auth/register`) → JWT Token

```javascript
// API Endpoints
POST http://localhost:3001/api/auth/login    // {email, password}
POST http://localhost:3001/api/auth/register // {name, email, password}
// Returns: {user: {userId, name}, token: JWT}
```

#### 2. **Video Learning (PlaybackApp Component)**
The main interactive component with:
- **YouTube Video Input**: User provides YouTube URL
- **Transcript Extraction**: Calls Python backend to get transcript with timestamps
- **Keyword Generation**: Extracts key concepts from video
- **Screenshot Capture**: Captures specific moments at timestamps
- **Notes Taking**: Sticky notes for important concepts
- **Real-time Chat**: Q&A about video content using Pinecone vector DB

**Flow**:
```
User submits YouTube URL
    ↓
Python Backend: /transcribe_with_timestamps
    ↓ (returns transcript with timing)
Pinecone: Store embeddings of transcript chunks
    ↓
User can ask questions
    ↓
Frontend API route (/api/chat): Query Pinecone for similar content
    ↓
OpenAI (gpt-3.5-turbo): Generate answer based on retrieved content
```

#### 3. **Quiz System**
- Location: `test/quiz/[quizId]/page.jsx`
- **Quiz Generation**: User selects topic → Python Backend generates MCQs
- **Question Format**:
```javascript
{
  question: "What is...",
  options: ["a", "b", "c", "d"],
  correct_answer: "answer text",
  hint: "helpful hint"
}
```
- **Scoring**: Tracks attempts, calculates scores based on first attempt success
- **Report**: Shows performance analysis after quiz completion

#### 4. **Viva Practice**
- Location: `test/viva/page.jsx`
- **Viva Questions**: AI generates theoretical questions using GROQ LLM
- **Answer Evaluation**: User records audio → Backend provides feedback
- **Feedback Metrics**: Literal score (word matching) + Semantic score (meaning)

---

## 🖥️ NODE.JS BACKEND (Express.js)

### **Structure**
```
backend/
├── index.js                          # Main server (121 lines)
├── package.json
├── models/
│   └── User.js                       # MongoDB User schema
├── controllers/
│   ├── auth.js                       # Login/Register logic
│   └── screenshotController.js       # YouTube screenshot capture (182 lines)
├── routes/
│   ├── auth.js                       # Auth routes
│   └── screenshotRoutes.js           # Screenshot routes
├── middleware/
│   ├── authentication.js             # JWT verification
│   ├── error-handler.js              # Error handling
│   └── not-found.js                  # 404 handler
├── db/
│   └── connect.js                    # MongoDB connection
└── errors/
    ├── custom-api.js
    ├── bad-request.js
    └── unauthenticated.js
```

### **Key Dependencies**
```json
{
  "express": "^4.21.2",               // Web framework
  "mongoose": "^8.10.1",              // MongoDB ODM
  "jsonwebtoken": "^9.0.2",           // JWT auth
  "bcryptjs": "^3.0.0",               // Password hashing
  "cors": "^2.8.5",                   // Cross-origin requests
  "puppeteer": "^24.3.0",             // Browser automation
  "@google/generative-ai": "^0.22.0", // Gemini API
  "axios": "^1.8.1"                   // HTTP client
}
```

### **API Endpoints & Functionality**

#### 1. **Authentication Endpoints**
```javascript
POST /api/auth/login
  Body: { email, password }
  Response: { user: {userId, name}, token: JWT }
  
POST /api/auth/register
  Body: { name, email, password }
  Response: { user: {userId, name}, token: JWT }
```

**User Model** (MongoDB):
```javascript
{
  name: String,
  email: String (unique),
  password: String (bcrypt hashed)
}
```

#### 2. **Screenshot Endpoint**
```javascript
POST /api/screenshots/youtube
  Body: { videoId, timestamp }
  Process:
    1. Launch Puppeteer browser
    2. Navigate to YouTube embed URL at timestamp
    3. Wait for video to load
    4. Capture screenshot
    5. Send to Gemini 1.5 Flash for AI description
  Response: { screenshot_url, description }
```

**Screenshot Controller Details** (182 lines):
- Opens YouTube embedded video in headless browser
- Waits 7 seconds for rendering
- Captures screenshot via Puppeteer
- Converts to PNG
- Sends to Gemini for AI-generated explanation
- Stores image in `frontend/temp/` directory
- Returns via `/screenshots` static route

#### 3. **Search Resources Endpoint**
```javascript
GET /search?keywords=keyword1,keyword2
  Returns: {
    videos: [
      { title, url, channel },
      ...
    ],
    articles: [
      { title, url, snippet },
      ...
    ]
  }
  Uses:
    - YouTube API for video search
    - Google Custom Search API for articles (educational sites)
```

#### 4. **Middleware & Error Handling**
- **CORS**: Enabled for frontend communication
- **JWT Authentication**: Middleware to verify tokens
- **Error Handlers**: Custom error classes for API consistency
- **Static Files**: Serves screenshots from `/screenshots` route

---

## 🐍 PYTHON BACKEND (Flask)

### **Structure**
```
ml/
├── app.py                            # Main Flask server (388 lines)
├── requirements.txt
├── quiz.py                           # MCQ generation (90 lines)
├── viva_tool_final.py                # Viva Q&A logic
├── transcripts_from_yt_final.py      # YouTube transcript extraction
├── yt_notes.py                       # Note generation from video
├── keyword_identification_from_video.py # Keyword extraction
├── qna_using_pinecone.py             # Pinecone Q&A integration
├── generic_chatbot.py                # Chatbot utility
├── video_extraction.py
├── pinecone.ipynb                    # Pinecone setup notebooks
├── quiz.ipynb
├── gem.ipynb
└── static/
```

### **Key Dependencies**
```txt
flask & flask-cors                    # Web framework
langchain & langchain-groq            # LLM orchestration
groq                                  # GROQ API client
youtube-transcript-api                # YouTube transcript fetching
youtube_search                        # Video search
pinecone & pinecone-client            # Vector database
numpy & pandas                        # Data processing
requests                              # HTTP requests
pytube                                # Video download
```

### **API Endpoints**

#### 1. **Quiz Generation**
```javascript
POST http://localhost:5001/quiz
  Body: { topic: "Biology", num_questions: 5 }
  Logic:
    - Uses LangChain + GROQ Llama 3.1 8B
    - Generates structured MCQ questions
    - Schema includes: question, options (a,b,c,d), correct_answer, hint
  Response: {
    quiz_questions: [
      {
        question: "...",
        all_4_options: {a: "...", b: "...", c: "...", d: "..."},
        correct_answer: "...",
        correct_answer_option: "a",
        hint: "..."
      },
      ...
    ]
  }
```

#### 2. **Viva Practice**
```javascript
POST /viva
  Body: { topics: "Topic1,Topic2" }
  Response: { question: "...", answer: "..." }
  
POST /viva/feedback
  Body: (form-data)
    - question: "..."
    - answer: "..."
    - user_answer: "..."
    - audio_file: (WebM audio)
  Response: { feedback: "..." }
```

**Viva Logic** (viva_tool_final.py):
- Generates theoretical questions using GROQ Llama
- Maintains chat history to avoid duplicates
- Evaluates user answers against AI-generated answer
- Provides feedback: correctness assessment + literal & semantic scores
- Limited to 30 words feedback

#### 3. **YouTube Transcript Extraction**
```javascript
POST /transcribe_with_timestamps
  Body: { youtube_url: "https://youtube.com/watch?v=..." }
  Logic:
    - Extracts video ID from URL
    - Uses YouTubeTranscriptApi to get captions
    - Groups transcript into ~2-minute chunks
    - Includes start/end timestamps
  Response: {
    transcript_with_timestamps: [
      { start: 0, end: 120, text: "..." },
      ...
    ]
  }

POST /transcribe_text
  Body: { youtube_url: "..." }
  Response: { transcript_text: "full concatenated transcript" }
```

#### 4. **Keyword Generation**
```javascript
POST /generate_keywords
  Body: { youtube_url: "..." }
  Logic:
    - Extracts transcript
    - Uses LLM to identify key concepts
  Response: { keywords: ["concept1", "concept2", ...] }
```

#### 5. **Notes Generation**
```javascript
POST /yt_notes
  Body: { youtube_url: "..." }
  Response: { notes: "formatted notes from video content" }
```

#### 6. **Complete Processing (All-in-One)**
```javascript
POST /all
  Body: { youtube_url: "..." }
  Returns:
    - Transcript with timestamps
    - Full transcript text
    - Keywords
    - Notes
    - Embeddings stored in Pinecone
  (Comprehensive analysis endpoint)
```

---

## 🔗 Frontend-Backend Integration Points

### **Data Flow Diagram**

```
┌─────────────────────────┐
│   Frontend (Next.js)    │
├─────────────────────────┤
│ User Input:             │
│ - YouTube URL           │
│ - Quiz Topic            │
│ - Viva Topic            │
└────────┬────────────────┘
         │
    ┌────▼─────────────────────────────────┐
    │ 1. GET TRANSCRIPT & KEYWORDS          │
    │ POST localhost:5001/transcribe...     │
    │ POST localhost:5001/generate_keywords │
    └────┬─────────────────────────────────┘
         │
    ┌────▼──────────────────────────────────┐
    │ 2. CAPTURE SCREENSHOTS                 │
    │ POST localhost:3001/api/screenshots    │
    │ Uses Puppeteer + Gemini API            │
    └────┬──────────────────────────────────┘
         │
    ┌────▼──────────────────────────────────┐
    │ 3. STORE EMBEDDINGS IN PINECONE        │
    │ - Python backend stores transcript    │
    │   embeddings in Pinecone              │
    └────┬──────────────────────────────────┘
         │
    ┌────▼──────────────────────────────────┐
    │ 4. USER ASKS QUESTIONS                 │
    │ POST localhost:3000/api/chat/          │
    │ - Query Pinecone for similar chunks   │
    │ - Get answer from OpenAI              │
    └────┬──────────────────────────────────┘
         │
    ┌────▼──────────────────────────────────┐
    │ 5. QUIZ & VIVA REQUESTS                │
    │ POST localhost:5001/quiz               │
    │ POST localhost:5001/viva               │
    └──────────────────────────────────────┘
```

### **API Call Examples**

#### **Complete Learning Workflow**

```javascript
// 1. User Logs In
const login = async (email, password) => {
  const res = await axios.post(
    'http://localhost:3001/api/auth/login',
    { email, password }
  );
  localStorage.setItem('token', res.data.token);
};

// 2. User Provides YouTube URL (in PlaybackApp)
const processVideo = async (youtubeUrl) => {
  // Get transcript with timestamps
  const transcriptRes = await axios.post(
    'http://localhost:5001/transcribe_with_timestamps',
    { youtube_url: youtubeUrl }
  );
  
  // Get keywords
  const keywordsRes = await axios.post(
    'http://localhost:5001/generate_keywords',
    { youtube_url: youtubeUrl }
  );
  
  return {
    timestamps: transcriptRes.data.transcript_with_timestamps,
    keywords: keywordsRes.data.keywords
  };
};

// 3. User Clicks on Timestamp
const captureScreenshot = async (videoId, timestamp) => {
  const res = await axios.post(
    'http://localhost:3001/api/screenshots/youtube',
    { videoId, timestamp }
  );
  // Returns screenshot image + AI description
};

// 4. User Asks Question About Video
const askQuestion = async (question, messages) => {
  const res = await axios.post(
    'http://localhost:3000/api/chat/',
    { messages: [...messages, {role: 'user', content: question}] }
  );
  // Frontend API route:
  // - Queries Pinecone for relevant transcript chunks
  // - Sends context + question to OpenAI
  // - Returns answer
};

// 5. User Takes Quiz
const takeQuiz = async (topic) => {
  const res = await axios.post(
    'http://localhost:5001/quiz',
    { topic, num_questions: 5 },
    { headers: { Authorization: `Bearer ${token}` } }
  );
  // Returns array of MCQ questions with options
};

// 6. User Practices Viva
const getVivaQuestion = async (topics) => {
  const res = await axios.post(
    'http://localhost:5001/viva',
    { topics }
  );
  // Returns: {question, answer}
};

const submitVivaAnswer = async (question, answer, userAnswer, audioFile) => {
  const formData = new FormData();
  formData.append('question', question);
  formData.append('answer', answer);
  formData.append('user_answer', userAnswer);
  formData.append('audio_file', audioFile);
  
  const res = await axios.post(
    'http://localhost:5001/viva/feedback',
    formData
  );
  // Returns structured feedback
};
```

---

## 💾 Database Structure

### **MongoDB (Node Backend)**
```javascript
// Users Collection
{
  _id: ObjectId,
  name: String,
  email: String (unique),
  password: String (bcrypt hashed),
  createdAt: Date
}
```

### **Pinecone (Vector Database - Frontend/Python)**
```
Index: "synergy"
Namespace: "ns1"

Vector Dimensions: 1024 (text-embedding-3-small)
Metadata: {
  text: "transcript chunk",
  start: number (seconds),
  end: number (seconds)
}
```

---

## 🔐 Authentication & Security

- **Flow**: Registration/Login → Password hashed with bcryptjs → JWT generated
- **JWT Secret**: 'thisismyrandomsecret' (defined in User.js)
- **Token Lifetime**: From environment variable (JWT_LIFETIME)
- **Token Storage**: localStorage (frontend)
- **Token Verification**: Optional middleware on protected routes

---

## 🌐 External APIs & Services

| Service | Purpose | Used By |
|---------|---------|---------|
| **GROQ API** | LLM for Q&A, Viva, Quiz | Python Backend |
| **OpenAI** | Embeddings & Chat | Frontend /api/chat |
| **Google Gemini 1.5** | Screenshot explanation | Node Backend |
| **YouTube API** | Video search | Node Backend |
| **Google Custom Search** | Article search | Node Backend |
| **Pinecone** | Vector embeddings storage | Frontend + Python |
| **Hugging Face** | Emotion recognition API | Python (viva) |

---

## 🚀 Running the Application

```bash
# Terminal 1: Node Backend
cd backend
npm install
npm run dev  # Runs on port 3001

# Terminal 2: Python Backend
cd ml
python -m venv venv
source venv/Scripts/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py  # Runs on port 5001

# Terminal 3: Frontend
cd frontend
npm install
npm run dev  # Runs on port 3000
```

---

## 🔄 Request/Response Flow Summary

### **Quiz Request**
```
Frontend (test/quiz/[quizId]/page.jsx)
  ↓
POST localhost:5001/quiz (Python)
  ↓
quiz.py → LangChain + GROQ Llama
  ↓
Response: {quiz_questions: [...]}
  ↓
Frontend renders questions and handles scoring
  ↓
POST localhost:5001/... (report data) [optional]
```

### **Video Learning Request**
```
Frontend (playback-app.jsx)
  ↓
User enters YouTube URL
  ↓
POST localhost:5001/transcribe_with_timestamps
  ↓
Response: {transcript_with_timestamps: [...]}
  ↓
Python stores embeddings in Pinecone
  ↓
POST localhost:5001/generate_keywords
  ↓
Response: {keywords: [...]}
  ↓
Frontend displays transcript, keywords, timeline
  ↓
User asks question
  ↓
POST localhost:3000/api/chat (Frontend route)
  ↓
Query Pinecone + OpenAI
  ↓
Display answer
```

---

## 📊 Component Relationships

```
PlaybackApp (Main Component)
├── Video Player (videoSlice Redux)
├── Transcript Viewer (transcriptSlice Redux)
├── Chat Interface
│   ├── Message Input
│   ├── Message Display
│   └── API: /api/chat (Pinecone + OpenAI)
├── Screenshot Viewer
│   └── API: POST /api/screenshots/youtube
├── Notes Section
├── Quiz Modal
│   └── API: POST /quiz
├── Tabs Navigation
│   ├── Transcript Tab
│   ├── Q&A Tab
│   ├── Notes Tab
│   ├── Viva Tab
│   │   └── API: POST /viva, POST /viva/feedback
│   └── Timer
```

---

## 🎯 Key Features & Their Implementation

| Feature | Frontend | Node Backend | Python Backend |
|---------|----------|--------------|-----------------|
| **Login/Register** | Login form | /api/auth routes + JWT | - |
| **Video Playback** | HTML5 video | - | - |
| **Transcript Extraction** | UI display | - | /transcribe endpoints |
| **Keyword Generation** | UI display | - | /generate_keywords |
| **Screenshot Capture** | Display, trigger | /api/screenshots | (Gemini description) |
| **Chat/Q&A** | Chat interface | - | (Pinecone query) |
| **Quiz Generation** | Quiz page | - | /quiz endpoint |
| **Quiz Scoring** | Calculate & display | - | - |
| **Viva Practice** | Record answerviva page | - | /viva endpoints |
| **Search Resources** | (SearchPage component) | /search endpoint | - |

---

## ⚠️ Important Notes

1. **Port Configuration**: Frontend (3000), Node (3001), Python (5001)
2. **CORS**: Enabled in Python and Node backends
3. **API Keys**: Required in `.env` files:
   - **Frontend**: NEXT_PUBLIC_GEMINI_API_KEY, PINECONE_API_KEY
   - **Node**: MONGO_URI, YOUTUBE_API_KEY, GOOGLE_API_KEY, GOOGLE_CSE_ID, GEMINI_API_KEY
   - **Python**: GROQ_API_KEY, PINECONE_API_KEY, HUGGINGFACE_API_KEY, YOUTUBE_API_KEY
4. **MongoDB**: Required for user authentication
5. **Pinecone**: Required for vector storage of transcripts
6. **Puppeteer**: Used for screenshot capture (headless browser)
7. **LangChain**: Orchestrates various LLM tasks

