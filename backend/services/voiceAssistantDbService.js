const VoiceAssistant = require('../models/VoiceAssistant');

const saveVoiceAssistant = async (data) => {
  try {
    console.log('=== saveVoiceAssistant START ===');
    console.log('Data:', JSON.stringify(data, null, 2));

    const voiceAssistant = new VoiceAssistant({
      voiceName: data.voiceName,
      voiceId: data.voiceId,
      voiceDescription: data.voiceDescription || '',
      accent: data.accent || 'indian',
      voiceLabels: data.voiceLabels || { language: 'english' },
      assistantId: data.assistantId,
      assistantName: data.assistantName,
      systemPrompt: data.systemPrompt || '',
      firstMessage: data.firstMessage || 'Hello! How can I assist you today?',
      voiceSettings: data.voiceSettings || {
        speed: 1.0,
        stability: 0.5,
        similarityBoost: 0.75,
      },
    });

    const saved = await voiceAssistant.save();
    console.log('Saved to database with ID:', saved._id);

    return {
      success: true,
      data: saved,
      message: 'Voice assistant saved to database',
    };
  } catch (error) {
    console.error('=== saveVoiceAssistant ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
    };
  }
};

const getAllVoiceAssistants = async () => {
  try {
    const records = await VoiceAssistant.find().sort({ createdAt: -1 });
    return {
      success: true,
      data: records,
      message: `Found ${records.length} voice assistant records`,
    };
  } catch (error) {
    console.error('=== getAllVoiceAssistants ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
    };
  }
};

const getVoiceAssistantByAssistantId = async (assistantId) => {
  try {
    const record = await VoiceAssistant.findOne({ assistantId });
    if (!record) {
      return {
        success: false,
        error: 'Voice assistant record not found',
      };
    }
    return {
      success: true,
      data: record,
      message: 'Voice assistant record found',
    };
  } catch (error) {
    console.error('=== getVoiceAssistantByAssistantId ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
    };
  }
};

const deleteVoiceAssistantRecord = async (assistantId) => {
  try {
    const result = await VoiceAssistant.findOneAndDelete({ assistantId });
    if (!result) {
      return {
        success: false,
        error: 'Voice assistant record not found',
      };
    }
    return {
      success: true,
      data: result,
      message: 'Voice assistant record deleted from database',
    };
  } catch (error) {
    console.error('=== deleteVoiceAssistantRecord ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
    };
  }
};

module.exports = {
  saveVoiceAssistant,
  getAllVoiceAssistants,
  getVoiceAssistantByAssistantId,
  deleteVoiceAssistantRecord,
};
