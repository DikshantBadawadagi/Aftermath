const fs = require('fs');
const path = require('path');
const axios = require('axios');

const ELEVEN_LABS_API_KEY = process.env.ELEVEN_LABS_API_KEY;
const ELEVEN_LABS_BASE_URL = 'https://api.elevenlabs.io/v1';

const cloneVoiceWithElevenLabs = async (
  voiceName,
  description,
  audioFilePaths,
  removeBackgroundNoise = true,
  accent = 'indian',
  customLabels = null,
  language = 'en'
) => {
  try {
    console.log('=== cloneVoiceWithElevenLabs START ===');
    console.log('Voice name:', voiceName);
    console.log('Description:', description);
    console.log('Accent:', accent);
    console.log('Audio files:', audioFilePaths);
    console.log('Remove background noise:', removeBackgroundNoise);

    if (!ELEVEN_LABS_API_KEY) {
      throw new Error('ELEVEN_LABS_API_KEY is not configured in environment variables');
    }

    if (!voiceName || typeof voiceName !== 'string') {
      throw new Error('voiceName is required and must be a string');
    }

    if (!description || typeof description !== 'string') {
      throw new Error('description is required and must be a string');
    }

    if (!Array.isArray(audioFilePaths) || audioFilePaths.length === 0) {
      throw new Error('audioFilePaths must be a non-empty array');
    }

    for (const filePath of audioFilePaths) {
      if (!fs.existsSync(filePath)) {
        throw new Error(`Audio file not found: ${filePath}`);
      }
    }

    const langMap = { en: 'english', hi: 'hindi', mr: 'marathi', es: 'spanish' };
    const labels = {
      language: langMap[language] || 'english',
      accent: (accent || 'indian').toLowerCase(),
      ...(customLabels || {}),
    };

    console.log('=== LABELS DEBUG ===');
    console.log('Labels object:', labels);
    console.log('Labels JSON string:', JSON.stringify(labels));
    console.log('==================');

    const FormData = require('form-data');
    const form = new FormData();

    form.append('name', voiceName);
    form.append('description', description);

    const labelsJson = JSON.stringify(labels);
    form.append('labels', labelsJson);

    console.log('=== FORMDATA DEBUG ===');
    console.log('FormData fields being sent:');
    console.log('  - name:', voiceName);
    console.log('  - description:', description);
    console.log('  - labels (JSON):', labelsJson);
    console.log('  - labels (parsed):', JSON.parse(labelsJson));
    console.log('=======================');

    for (const filePath of audioFilePaths) {
      form.append('files', fs.createReadStream(filePath), path.basename(filePath));
      console.log('Added file:', path.basename(filePath));
    }

    console.log('Calling ElevenLabs API...');
    const response = await axios.post(
      `${ELEVEN_LABS_BASE_URL}/voices/add`,
      form,
      {
        headers: {
          'xi-api-key': ELEVEN_LABS_API_KEY,
          ...form.getHeaders(),
        },
      }
    );

    console.log('=== API RESPONSE ===');
    console.log('Status:', response.status);
    console.log('Response data:', JSON.stringify(response.data, null, 2));
    console.log('==================');

    const voiceId = response.data.voice_id;

    console.log('\nWaiting 2 seconds before verifying labels...');
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const verification = await getVoiceDetails(voiceId);
    console.log('=== VERIFICATION ===');
    console.log('Voice labels from API:', verification.data?.labels);
    console.log('==================');

    return {
      success: true,
      data: response.data,
      voiceId: voiceId,
      labels: verification.data?.labels,
      message: `Voice "${voiceName}" successfully cloned with ${accent} accent. Voice ID: ${voiceId}`,
    };
  } catch (error) {
    console.error('=== cloneVoiceWithElevenLabs ERROR ===');
    console.error('Error type:', typeof error);
    console.error('Error message:', error.message);

    if (error.response?.data) {
      console.error('Response data:', error.response.data);
    }

    return {
      success: false,
      error: error.message,
      message: `Failed to clone voice: ${error.message}`,
    };
  }
};

const getVoiceDetails = async (voiceId) => {
  try {
    if (!ELEVEN_LABS_API_KEY) {
      throw new Error('ELEVEN_LABS_API_KEY is not configured');
    }

    if (!voiceId) {
      throw new Error('voiceId is required');
    }

    const response = await axios.get(`${ELEVEN_LABS_BASE_URL}/voices/${voiceId}`, {
      headers: {
        'xi-api-key': ELEVEN_LABS_API_KEY,
      },
    });

    console.log('=== Full Voice Details Response ===');
    console.log('Status:', response.status);
    console.log('Full response data:', JSON.stringify(response.data, null, 2));
    console.log('Labels in response:', response.data.labels || 'NO LABELS FOUND');
    console.log('==============================');

    return {
      success: true,
      data: response.data,
      message: 'Voice details retrieved successfully',
    };
  } catch (error) {
    console.error('=== getVoiceDetails ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
    };
  }
};

const getClonedVoices = async () => {
  try {
    if (!ELEVEN_LABS_API_KEY) {
      throw new Error('ELEVEN_LABS_API_KEY is not configured');
    }

    const response = await axios.get(`${ELEVEN_LABS_BASE_URL}/voices`, {
      headers: {
        'xi-api-key': ELEVEN_LABS_API_KEY,
      },
    });

    console.log('=== ALL VOICES ===');
    if (response.data.voices && Array.isArray(response.data.voices)) {
      response.data.voices.forEach((voice) => {
        console.log(`\nVoice: ${voice.name} (${voice.voice_id})`);
        console.log(`  Category: ${voice.category}`);
        console.log(`  Labels:`, voice.labels || 'None');
        console.log(`  Description: ${voice.description || 'N/A'}`);
      });
    }
    console.log('================\n');

    return {
      success: true,
      data: response.data,
      message: 'Retrieved all voices',
    };
  } catch (error) {
    console.error('=== getClonedVoices ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
    };
  }
};

const updateVoiceLabels = async (voiceId, customLabels = {}) => {
  try {
    console.log(`\nUpdating labels for voice: ${voiceId}`);

    const labels = {
      language: 'english',
      accent: (customLabels.accent || 'indian').toLowerCase(),
      ...customLabels,
    };

    console.log('Setting labels:', labels);

    const response = await axios.post(
      `${ELEVEN_LABS_BASE_URL}/voices/${voiceId}/edit`,
      { labels },
      {
        headers: {
          'xi-api-key': ELEVEN_LABS_API_KEY,
          'Content-Type': 'application/json',
        },
      }
    );

    console.log('Labels updated successfully');
    console.log('Response:', JSON.stringify(response.data, null, 2));

    await new Promise((resolve) => setTimeout(resolve, 1000));
    const updated = await getVoiceDetails(voiceId);

    if (updated.success) {
      console.log('Verification successful - labels are now:');
      console.log('  Updated labels:', updated.data.labels);
    }

    return {
      success: true,
      data: updated.data,
      message: 'Labels updated successfully',
    };
  } catch (error) {
    console.error('Error updating voice labels:', error.message);
    if (error.response?.data) {
      console.error('Response data:', error.response.data);
    }

    return {
      success: false,
      error: error.message,
    };
  }
};

const deleteClonedVoice = async (voiceId) => {
  try {
    if (!ELEVEN_LABS_API_KEY) {
      throw new Error('ELEVEN_LABS_API_KEY is not configured');
    }

    if (!voiceId) {
      throw new Error('voiceId is required');
    }

    console.log(`\nDeleting voice: ${voiceId}`);

    const response = await axios.delete(
      `${ELEVEN_LABS_BASE_URL}/voices/${voiceId}`,
      {
        headers: {
          'xi-api-key': ELEVEN_LABS_API_KEY,
        },
      }
    );

    console.log('Voice deleted successfully');
    console.log('Response:', JSON.stringify(response.data, null, 2));

    return {
      success: true,
      data: response.data,
      message: 'Voice deleted successfully',
    };
  } catch (error) {
    console.error('=== deleteClonedVoice ERROR ===');
    console.error('Error message:', error.message);

    if (error.response?.status === 404) {
      return {
        success: false,
        error: 'Voice not found',
        message: 'The voice you are trying to delete does not exist',
      };
    }

    return {
      success: false,
      error: error.message,
      message: `Failed to delete voice: ${error.message}`,
    };
  }
};

module.exports = {
  cloneVoiceWithElevenLabs,
  getClonedVoices,
  deleteClonedVoice,
  getVoiceDetails,
  updateVoiceLabels,
};
