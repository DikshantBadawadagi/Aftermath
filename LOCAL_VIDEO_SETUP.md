# Local Video Upload & Transcription Feature - Setup Guide

## 📋 What Was Done

### **Backend (Python - ml/app.py)**
Added a new endpoint: `POST /transcribe_local_video`

**Features:**
- Accepts video file uploads (mp4, avi, mov, mkv, flv, wmv, webm, mpg, mpeg)
- Saves videos to `frontend/temp` folder
- Extracts audio from video using MoviePy
- Transcribes audio using GROQ's Whisper API (whisper-large-v3-turbo)
- Returns transcript as JSON

**New Functions:**
1. `transcribe_local_video()` - Main endpoint handler
2. `extract_audio_from_video(video_path)` - Extracts audio using MoviePy
3. `transcribe_audio_with_groq(audio_path)` - Transcribes using GROQ Whisper API

### **Frontend (React - playback-app.jsx)**
Modified existing file upload handlers:

**Changes:**
1. Updated `handleFileChange()` - Now sends file to backend after setting video
2. Updated `handleDrop()` - Now sends file to backend after drag-and-drop
3. Added `uploadAndTranscribeLocalVideo()` - Handles file upload and transcript logging
4. Kept `handleDragOver()` and `handleDragLeave()` for UI feedback

**Behavior:**
- User uploads local video
- File is played in the video player
- File is sent to Python backend
- Backend extracts transcript via GROQ
- **Frontend console logs the transcript** (as requested)
- Toast notification confirms completion

### **Dependencies**
Updated `ml/requirements.txt` with:
- `moviepy` - For audio extraction from video
- `opencv-python` - Required by moviepy
- `librosa` - Audio processing library

---

## 🚀 Setup Instructions

### **Step 1: Install New Python Dependencies**
```bash
cd d:\Projects\edubot\ml
pip install moviepy opencv-python librosa
```

**Alternative - Install all requirements:**
```bash
pip install -r requirements.txt
```

### **Step 2: Verify .env Files**
Make sure `GROQ_API_KEY` is set in `.env` file in the `ml` folder:
```
GROQ_API_KEY=your_api_key_here
```

### **Step 3: Verify File Structure**
```
frontend/
└── temp/           (will be created automatically)
```
The temp folder is created automatically on first upload.

---

## ▶️ Testing the Feature

### **Start All Servers**

**Terminal 1: Node Backend (port 8000)**
```bash
cd d:\Projects\edubot\backend
npm run dev
```

**Terminal 2: Python Backend (port 5001)**
```bash
cd d:\Projects\edubot\ml
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

python app.py
```

**Terminal 3: Frontend (port 3000)**
```bash
cd d:\Projects\edubot\frontend
npm run dev
```

### **Test the Upload**

1. Open frontend: `http://localhost:3000/test` (after login)
2. Look for video upload section (local file input or drag-and-drop area)
3. Upload a video file (mp4, avi, mov, webm, etc.)
4. Wait for the backend to process:
   - Video saved to temp folder
   - Audio extracted
   - GROQ transcription
5. **Check browser console** (F12 → Console tab)
6. You should see logs like:
   ```
   📹 Uploading local video: myvideo.mp4
   ✅ Transcription complete!
   📝 Transcript: [Full transcribed text here]
   ```

---

## 📊 API Endpoint Details

### **Endpoint: POST /transcribe_local_video**

**Request:**
```
URL: http://localhost:5001/transcribe_local_video
Method: POST
Content-Type: multipart/form-data

Body:
- video_file: File (binary video data)
```

**Response (Success - 200):**
```json
{
  "transcript": "Full transcribed text from the video..."
}
```

**Response (Error - 400/500):**
```json
{
  "error": "Error description"
}
```

**Supported Video Formats:**
- mp4, avi, mov, mkv, flv, wmv, webm, mpg, mpeg

---

## 🔄 Data Flow

```
User uploads video (frontend)
        ↓
handleFileChange() / handleDrop()
        ↓
Creates video preview (blob URL)
        ↓
uploadAndTranscribeLocalVideo()
        ↓
FormData with video file
        ↓
POST http://localhost:5001/transcribe_local_video
        ↓
Backend: transcribe_local_video()
        ↓
1. Save file to frontend/temp/
2. Extract audio using MoviePy
3. Send audio to GROQ Whisper API
4. Get transcript
5. Clean up temp audio file
        ↓
Response: { transcript: "..." }
        ↓
Frontend: uploadAndTranscribeLocalVideo()
        ↓
1. Log transcript to console
2. Show toast notification
3. Ready for further use
```

---

## 🐛 Troubleshooting

### **Issue: ModuleNotFoundError: No module named 'moviepy'**
**Solution:** Run `pip install moviepy opencv-python librosa`

### **Issue: GROQ_API_KEY not set error**
**Solution:** Add GROQ_API_KEY to your `.env` file in the ml folder

### **Issue: Video not uploading**
**Solution:** 
- Check if file is in supported formats (mp4, avi, mov, etc.)
- Check browser console for specific error message
- Verify Python backend is running on port 5001

### **Issue: Transcription takes very long**
**Solution:** 
- GROQ API processes based on video length
- Large videos (1+ hour) may take several minutes
- Check terminal logs to see progress

### **Issue: "VideoFileClip requires ffmpeg"**
**Solution:** MoviePy needs ffmpeg:
```bash
# Windows (with chocolatey):
choco install ffmpeg

# macOS (with brew):
brew install ffmpeg

# Ubuntu/Debian:
sudo apt-get install ffmpeg
```

---

## 📝 Next Steps (Future Enhancements)

Once the transcript logging is working, you can:

1. **Save transcript to state:** Store in Redux for use throughout the app
2. **Display in transcript tab:** Show the transcript in the UI
3. **Generate keywords:** Add `/generate_keywords` call with transcript
4. **Store in Pinecone:** For Q&A functionality (like YouTube videos)
5. **Create timestamps:** Generate time-based chunks like YouTube transcripts
6. **Add to all features:** Extend screenshot capture, quiz, viva to work with local videos

---

## 📂 Files Modified

### **Backend**
- `ml/app.py` - Added `/transcribe_local_video` endpoint + helper functions
- `ml/requirements.txt` - Added moviepy, opencv-python, librosa

### **Frontend**
- `frontend/src/components/playback-app.jsx` - Modified file upload handlers + added uploadAndTranscribeLocalVideo function

---

## ✅ Verification Checklist

- [ ] Python dependencies installed (`moviepy`, `opencv-python`, `librosa`)
- [ ] GROQ_API_KEY set in `.env`
- [ ] All three servers running (8000, 5001, 3000)
- [ ] Can access frontend at http://localhost:3000
- [ ] Can upload video file
- [ ] Console shows transcription logs
- [ ] Toast notification appears
- [ ] Video plays in player
- [ ] temp folder created in frontend/

