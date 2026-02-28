const express = require('express');
const multer = require('multer');
const path = require('path');
const { extractYoutubeAudioController, extractVideoAudioController } = require('../controllers/videoController');

const router = express.Router();

const uploadsDir = path.join(__dirname, '../../uploads/video');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const extension = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, extension);
    cb(null, `${baseName}-${timestamp}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB for videos
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'video/mp4',
      'video/webm',
      'video/ogg',
      'video/mpeg',
      'video/quicktime',
      'video/x-msvideo',
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Accepted types: ${allowedMimes.join(', ')}`));
    }
  },
});

// POST - Extract audio from YouTube URL
router.post('/extract-youtube-audio', extractYoutubeAudioController);

// POST - Extract audio from uploaded video file
router.post('/extract-video-audio', upload.single('video'), extractVideoAudioController);

module.exports = router;
