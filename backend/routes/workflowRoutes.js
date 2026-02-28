const express = require('express');
const multer = require('multer');
const path = require('path');
const {
  completeVoiceAndAssistantWorkflowController,
} = require('../controllers/voiceAssistantWorkflowController');

const router = express.Router();

const uploadsDir = path.join(__dirname, '../../uploads/audio');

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
    fileSize: 50 * 1024 * 1024, // 50MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'audio/mpeg',
      'audio/wav',
      'audio/mp4',
      'video/mp4',
      'audio/webm',
      'video/webm',
      'audio/ogg',
      'application/ogg',
      'audio/x-wav',
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Accepted types: ${allowedMimes.join(', ')}`));
    }
  },
});

// Middleware that conditionally applies multer only for multipart requests
const optionalUpload = (req, res, next) => {
  const contentType = req.headers['content-type'] || '';
  if (contentType.includes('multipart/form-data')) {
    return upload.array('files', 5)(req, res, next);
  }
  // For JSON requests, ensure req.files exists as empty array
  req.files = req.files || [];
  next();
};

router.post('/complete-workflow', optionalUpload, completeVoiceAndAssistantWorkflowController);

module.exports = router;
