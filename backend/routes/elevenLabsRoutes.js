const express = require('express');
const multer = require('multer');
const path = require('path');
const {
  cloneVoiceController,
  getVoicesController,
  deleteVoiceController,
  getVoiceDetailsController,
  updateVoiceLabelsController,
} = require('../controllers/elevenLabsController');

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

router.post('/clone-voice', upload.array('files', 5), cloneVoiceController);
router.get('/voices', getVoicesController);
router.post('/delete-voice', deleteVoiceController);
router.get('/voices/:voiceId', getVoiceDetailsController);
router.post('/update-labels', updateVoiceLabelsController);

module.exports = router;
