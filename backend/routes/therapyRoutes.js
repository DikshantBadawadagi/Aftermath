const express = require('express');
const {
  startTherapyCall,
  latestSession,
  sessionMessages,
  saveSession,
  healthCheck,
} = require('../controllers/therapyController');

const router = express.Router();

// POST - Initiate an outbound call to user's phone number
router.post('/start-therapy-call', startTherapyCall);

// GET - Get latest therapy session details
router.get('/latest-session', latestSession);

// GET - Get all messages from latest session with sentiment
router.get('/session-messages', sessionMessages);

// POST - Save therapy session
router.post('/save-session', saveSession);

// GET - Health check
router.get('/health', healthCheck);

module.exports = router;
