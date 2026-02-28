const {
  createVapiAssistantWithClonedVoice,
  getVapiAssistants,
  getVapiAssistant,
  deleteVapiAssistant,
} = require('../services/vapiAssistantService');

const createAssistantWithClonedVoiceController = async (req, res) => {
  try {
    console.log('=== createAssistantWithClonedVoiceController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { voiceId, name, systemPrompt, firstMessage, speed, stability, similarityBoost } = req.body;

    if (!voiceId || typeof voiceId !== 'string' || voiceId.trim() === '') {
      console.log('Validation failed - voiceId is required');
      return res.status(400).json({
        success: false,
        error: 'voiceId is required and must be a non-empty string',
      });
    }

    if (!name || typeof name !== 'string' || name.trim() === '') {
      console.log('Validation failed - name is required');
      return res.status(400).json({
        success: false,
        error: 'name is required and must be a non-empty string',
      });
    }

    if (!systemPrompt || typeof systemPrompt !== 'string' || systemPrompt.trim() === '') {
      console.log('Validation failed - systemPrompt is required');
      return res.status(400).json({
        success: false,
        error: 'systemPrompt is required and must be a non-empty string',
      });
    }

    console.log('Validation passed');

    const config = {
      name: name.trim(),
      systemPrompt: systemPrompt.trim(),
      firstMessage: firstMessage ? firstMessage.trim() : 'Hello! How can I assist you today?',
      speed: speed || 1.0,
      stability: stability || 0.5,
      similarityBoost: similarityBoost || 0.75,
    };

    console.log('Calling createVapiAssistantWithClonedVoice...');
    const result = await createVapiAssistantWithClonedVoice(voiceId.trim(), config);

    if (result.success) {
      console.log('Assistant creation successful');
      res.json({
        success: true,
        message: result.message,
        assistantId: result.assistantId,
        voiceId: result.voiceId,
        data: result.data,
      });
    } else {
      console.log('Assistant creation failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
        details: result.details,
      });
    }
  } catch (error) {
    console.error('=== createAssistantWithClonedVoiceController ERROR ===');
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);

    res.status(500).json({
      success: false,
      error: 'An error occurred while creating the assistant',
      message: error.message,
    });
  }
};

const getAssistantsController = async (req, res) => {
  try {
    console.log('=== getAssistantsController START ===');

    const result = await getVapiAssistants();

    if (result.success) {
      console.log('Retrieved assistants successfully');
      res.json({
        success: true,
        message: result.message,
        count: result.data.length,
        assistants: result.data,
      });
    } else {
      console.log('Failed to retrieve assistants:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('=== getAssistantsController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while retrieving assistants',
      message: error.message,
    });
  }
};

const getAssistantController = async (req, res) => {
  try {
    console.log('=== getAssistantController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { assistantId } = req.body;

    if (!assistantId || typeof assistantId !== 'string' || assistantId.trim() === '') {
      console.log('Validation failed - assistantId is required');
      return res.status(400).json({
        success: false,
        error: 'assistantId is required and must be a non-empty string',
      });
    }

    console.log('Calling getVapiAssistant...');
    const result = await getVapiAssistant(assistantId.trim());

    if (result.success) {
      console.log('Assistant retrieved successfully');
      res.json({
        success: true,
        message: result.message,
        assistant: result.data,
      });
    } else {
      console.log('Failed to retrieve assistant:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('=== getAssistantController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while retrieving the assistant',
      message: error.message,
    });
  }
};

const deleteAssistantController = async (req, res) => {
  try {
    console.log('=== deleteAssistantController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { assistantId } = req.body;

    if (!assistantId || typeof assistantId !== 'string' || assistantId.trim() === '') {
      console.log('Validation failed - assistantId is required');
      return res.status(400).json({
        success: false,
        error: 'assistantId is required and must be a non-empty string',
      });
    }

    console.log('Calling deleteVapiAssistant...');
    const result = await deleteVapiAssistant(assistantId.trim());

    if (result.success) {
      console.log('Assistant deleted successfully');
      res.json({
        success: true,
        message: result.message,
      });
    } else {
      console.log('Assistant deletion failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('=== deleteAssistantController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while deleting the assistant',
      message: error.message,
    });
  }
};

module.exports = {
  createAssistantWithClonedVoiceController,
  getAssistantsController,
  getAssistantController,
  deleteAssistantController,
};
