const {
  makeTherapyCall,
  getLatestTherapySession,
  getUserTherapyMessages,
  saveTherapySession,
} = require('../services/therapyService');

/**
 * POST /start-therapy-call
 * Initiates an outbound call to a user's phone number
 */
const startTherapyCall = async (req, res) => {
  try {
    const { phoneNumber, patientName } = req.body;
    if (!phoneNumber) {
      return res.status(400).json({ error: 'Phone number is required' });
    }

    const result = await makeTherapyCall(phoneNumber, patientName || 'Patient');
    res.json({ success: true, message: 'Call initiated', callData: result });
  } catch (err) {
    console.error('startTherapyCall error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * GET /latest-session
 * Get the latest therapy call session with summary
 */
const latestSession = async (req, res) => {
  try {
    const session = await getLatestTherapySession();
    res.json(session || { message: 'No sessions found' });
  } catch (err) {
    console.error('latestSession error:', err.message);
    res.status(500).json({ error: err.message });
  }
};

/**
 * GET /session-messages
 * Get all messages from the latest therapy session with sentiment analysis
 */
const sessionMessages = async (req, res) => {
  try {
    const messages = await getUserTherapyMessages();
    res.json(messages || { message: 'No messages found' });
  } catch (err) {
    console.error('sessionMessages error:', err.message);
    res.status(500).json({ error: err.message });
  }
};

/**
 * POST /save-session
 * Save the latest therapy session to storage
 */
const saveSession = async (req, res) => {
  try {
    const savedSession = await saveTherapySession();
    res.json({
      success: true,
      message: 'Session saved',
      sessionData: savedSession,
    });
  } catch (err) {
    console.error('saveSession error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * GET /health
 * Health check endpoint for therapy service
 */
const healthCheck = (req, res) => {
  res.json({
    status: 'AI Therapy Assistant is running!',
    timestamp: new Date().toISOString(),
  });
};

module.exports = {
  startTherapyCall,
  latestSession,
  sessionMessages,
  saveSession,
  healthCheck,
};
