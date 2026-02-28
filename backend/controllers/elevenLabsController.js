const {
  cloneVoiceWithElevenLabs,
  getClonedVoices,
  deleteClonedVoice,
  getVoiceDetails,
  updateVoiceLabels,
} = require('../services/elevenLabsService');

const cloneVoiceController = async (req, res) => {
  try {
    console.log('=== cloneVoiceController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    console.log('Files received:', req.files?.length || 0);

    const {
      voiceName,
      description,
      removeBackgroundNoise,
      accent,
      gender,
      age,
      use_case,
      tone,
      style,
    } = req.body;

    if (!voiceName || typeof voiceName !== 'string' || voiceName.trim() === '') {
      console.log('Validation failed - voiceName is required');
      return res.status(400).json({
        success: false,
        error: 'voiceName is required and must be a non-empty string',
      });
    }

    if (!description || typeof description !== 'string' || description.trim() === '') {
      console.log('Validation failed - description is required');
      return res.status(400).json({
        success: false,
        error: 'description is required and must be a non-empty string',
      });
    }

    if (!req.files || req.files.length === 0) {
      console.log('Validation failed - no files uploaded');
      return res.status(400).json({
        success: false,
        error: 'At least one audio file is required',
      });
    }

    console.log('Validation passed');

    const audioFilePaths = req.files.map((file) => file.path);
    console.log('Audio file paths:', audioFilePaths);

    const shouldRemoveNoise = removeBackgroundNoise === 'true' || removeBackgroundNoise === true;

    const customLabels = {};
    if (gender) customLabels.gender = gender.trim();
    if (age) customLabels.age = age.trim();
    if (use_case) customLabels.use_case = use_case.trim();
    if (tone) customLabels.tone = tone.trim();
    if (style) customLabels.style = style.trim();

    console.log('Custom labels:', customLabels);

    console.log('Calling cloneVoiceWithElevenLabs...');
    const result = await cloneVoiceWithElevenLabs(
      voiceName.trim(),
      description.trim(),
      audioFilePaths,
      shouldRemoveNoise,
      accent ? accent.trim() : 'indian',
      Object.keys(customLabels).length > 0 ? customLabels : null
    );

    if (result.success) {
      console.log('Voice cloning successful');
      res.json({
        success: true,
        message: result.message,
        voiceId: result.data.voice_id,
        accent: accent ? accent.trim() : 'indian',
        labels: customLabels,
        data: result.data,
      });
    } else {
      console.log('Voice cloning failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
        details: result.details,
      });
    }
  } catch (error) {
    console.error('=== cloneVoiceController ERROR ===');
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);

    res.status(500).json({
      success: false,
      error: 'An error occurred while cloning the voice',
      message: error.message,
    });
  }
};

const getVoicesController = async (req, res) => {
  try {
    console.log('=== getVoicesController START ===');

    const result = await getClonedVoices();

    if (result.success) {
      console.log('Retrieved voices successfully');
      res.json({
        success: true,
        message: result.message,
        count: result.data.length,
        voices: result.data,
      });
    } else {
      console.log('Failed to retrieve voices:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('=== getVoicesController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while retrieving voices',
      message: error.message,
    });
  }
};

const deleteVoiceController = async (req, res) => {
  try {
    console.log('=== deleteVoiceController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { voiceId } = req.body;

    if (!voiceId || typeof voiceId !== 'string' || voiceId.trim() === '') {
      console.log('Validation failed - voiceId is required');
      return res.status(400).json({
        success: false,
        error: 'voiceId is required and must be a non-empty string',
      });
    }

    console.log('Calling deleteClonedVoice...');
    const result = await deleteClonedVoice(voiceId.trim());

    if (result.success) {
      console.log('Voice deleted successfully');
      res.json({
        success: true,
        message: result.message,
      });
    } else {
      console.log('Voice deletion failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('=== deleteVoiceController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while deleting the voice',
      message: error.message,
    });
  }
};

const getVoiceDetailsController = async (req, res) => {
  try {
    console.log('=== getVoiceDetailsController START ===');

    const { voiceId } = req.params;

    if (!voiceId || typeof voiceId !== 'string' || voiceId.trim() === '') {
      console.log('Validation failed - voiceId is required');
      return res.status(400).json({
        success: false,
        error: 'voiceId is required as URL parameter',
      });
    }

    console.log('Calling getVoiceDetails...');
    const result = await getVoiceDetails(voiceId.trim());

    if (result.success) {
      console.log('Voice details retrieved successfully');
      res.json({
        success: true,
        message: result.message,
        voiceId: result.data.voice_id,
        name: result.data.name,
        labels: result.data.labels,
        data: result.data,
      });
    } else {
      console.log('Failed to retrieve voice details:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('=== getVoiceDetailsController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while retrieving voice details',
      message: error.message,
    });
  }
};

const updateVoiceLabelsController = async (req, res) => {
  try {
    console.log('=== updateVoiceLabelsController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { voiceId, labels } = req.body;

    if (!voiceId || typeof voiceId !== 'string' || voiceId.trim() === '') {
      console.log('Validation failed - voiceId is required');
      return res.status(400).json({
        success: false,
        error: 'voiceId is required and must be a non-empty string',
      });
    }

    if (!labels || typeof labels !== 'object') {
      console.log('Validation failed - labels is required and must be an object');
      return res.status(400).json({
        success: false,
        error: 'labels is required and must be an object with accent, gender, age, use_case, tone, style',
      });
    }

    console.log('Calling updateVoiceLabels...');
    const result = await updateVoiceLabels(voiceId.trim(), labels);

    if (result.success) {
      console.log('Voice labels updated successfully');
      res.json({
        success: true,
        message: result.message,
        voiceId: voiceId.trim(),
        updatedLabels: labels,
      });
    } else {
      console.log('Failed to update voice labels:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    console.error('=== updateVoiceLabelsController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while updating voice labels',
      message: error.message,
    });
  }
};

module.exports = {
  cloneVoiceController,
  getVoicesController,
  deleteVoiceController,
  getVoiceDetailsController,
  updateVoiceLabelsController,
};
