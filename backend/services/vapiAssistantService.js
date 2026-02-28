const axios = require('axios');

const VAPI_API_KEY = process.env.VAPI_API_KEY;
const VAPI_BASE_URL = 'https://api.vapi.ai';

const createVapiAssistantWithClonedVoice = async (voiceId, config) => {
  try {
    console.log('=== createVapiAssistantWithClonedVoice START ===');
    console.log('Voice ID:', voiceId);
    console.log('Config:', JSON.stringify(config, null, 2));

    if (!VAPI_API_KEY) {
      throw new Error('VAPI_API_KEY is not configured in environment variables');
    }

    if (!voiceId || typeof voiceId !== 'string') {
      throw new Error('voiceId is required and must be a string');
    }

    if (!config || typeof config !== 'object') {
      throw new Error('config object is required');
    }

    const { name, systemPrompt, firstMessage, speed, stability, similarityBoost } = config;

    if (!name || typeof name !== 'string') {
      throw new Error('config.name is required and must be a string');
    }

    if (!systemPrompt || typeof systemPrompt !== 'string') {
      throw new Error('config.systemPrompt is required and must be a string');
    }

    const assistantPayload = {
      name,
      voice: {
        provider: '11labs',
        voiceId: voiceId,
        speed: speed || 1.0,
        stability: stability || 0.5,
        similarityBoost: similarityBoost || 0.75,
      },
      model: {
        provider: 'openai',
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: systemPrompt,
          },
        ],
      },
      firstMessage: firstMessage || 'Hello! How can I assist you today?',
      endCallMessage: 'Thank you for calling. Goodbye!',
      maxDurationSeconds: 600,
      transcriber: {
        provider: 'deepgram',
      },
    };

    console.log('Creating assistant with payload:', JSON.stringify(assistantPayload, null, 2));

    console.log('Calling VAPI API...');
    const response = await axios.post(`${VAPI_BASE_URL}/assistant`, assistantPayload, {
      headers: {
        Authorization: `Bearer ${VAPI_API_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    console.log('VAPI API response status:', response.status);
    console.log('Assistant created:', JSON.stringify(response.data, null, 2));

    return {
      success: true,
      data: response.data,
      message: `Assistant "${name}" successfully created with cloned voice`,
      assistantId: response.data.id,
      voiceId: voiceId,
    };
  } catch (error) {
    console.error('=== createVapiAssistantWithClonedVoice ERROR ===');
    console.error('Error type:', typeof error);
    console.error('Error message:', error.message);
    console.error('Error details:', error.response?.data || error);

    return {
      success: false,
      error: error.message,
      details: error.response?.data || null,
    };
  }
};

const getVapiAssistants = async () => {
  try {
    console.log('=== getVapiAssistants START ===');

    if (!VAPI_API_KEY) {
      throw new Error('VAPI_API_KEY is not configured');
    }

    const response = await axios.get(`${VAPI_BASE_URL}/assistant`, {
      headers: {
        Authorization: `Bearer ${VAPI_API_KEY}`,
      },
    });

    console.log('Retrieved assistants:', response.data.assistants?.length || 0);

    return {
      success: true,
      data: response.data.assistants || [],
      message: `Found ${response.data.assistants?.length || 0} assistants`,
    };
  } catch (error) {
    console.error('=== getVapiAssistants ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
    };
  }
};

const getVapiAssistant = async (assistantId) => {
  try {
    console.log('=== getVapiAssistant START ===');
    console.log('Assistant ID:', assistantId);

    if (!VAPI_API_KEY) {
      throw new Error('VAPI_API_KEY is not configured');
    }

    if (!assistantId) {
      throw new Error('assistantId is required');
    }

    const response = await axios.get(`${VAPI_BASE_URL}/assistant/${assistantId}`, {
      headers: {
        Authorization: `Bearer ${VAPI_API_KEY}`,
      },
    });

    console.log('Retrieved assistant:', response.data);

    return {
      success: true,
      data: response.data,
      message: 'Assistant retrieved successfully',
    };
  } catch (error) {
    console.error('=== getVapiAssistant ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
    };
  }
};

const deleteVapiAssistant = async (assistantId) => {
  try {
    console.log('=== deleteVapiAssistant START ===');
    console.log('Assistant ID:', assistantId);

    if (!VAPI_API_KEY) {
      throw new Error('VAPI_API_KEY is not configured');
    }

    if (!assistantId) {
      throw new Error('assistantId is required');
    }

    const response = await axios.delete(`${VAPI_BASE_URL}/assistant/${assistantId}`, {
      headers: {
        Authorization: `Bearer ${VAPI_API_KEY}`,
      },
    });

    console.log('Assistant deleted successfully');

    return {
      success: true,
      message: `Assistant "${assistantId}" deleted successfully`,
    };
  } catch (error) {
    console.error('=== deleteVapiAssistant ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
    };
  }
};

module.exports = {
  createVapiAssistantWithClonedVoice,
  getVapiAssistants,
  getVapiAssistant,
  deleteVapiAssistant,
};
