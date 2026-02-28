# EduBot - Voice Clone + VAPI Assistant Controllers & Routes

## Controllers

### elevenLabsController.js

```javascript
import { cloneVoiceWithElevenLabs, getClonedVoices, deleteClonedVoice, getVoiceDetails, updateVoiceLabels } from '../services/elevenLabsService.js';
import path from 'path';

export const cloneVoiceController = async (req, res) => {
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
      style
    } = req.body;

    if (!voiceName || typeof voiceName !== 'string' || voiceName.trim() === '') {
      console.log('Validation failed - voiceName is required');
      return res.status(400).json({
        success: false,
        error: 'voiceName is required and must be a non-empty string'
      });
    }

    if (!description || typeof description !== 'string' || description.trim() === '') {
      console.log('Validation failed - description is required');
      return res.status(400).json({
        success: false,
        error: 'description is required and must be a non-empty string'
      });
    }

    if (!req.files || req.files.length === 0) {
      console.log('Validation failed - no files uploaded');
      return res.status(400).json({
        success: false,
        error: 'At least one audio file is required'
      });
    }

    console.log('Validation passed');

    const audioFilePaths = req.files.map(file => file.path);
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
        data: result.data
      });
    } else {
      console.log('Voice cloning failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
        details: result.details
      });
    }
  } catch (error) {
    console.error('=== cloneVoiceController ERROR ===');
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);

    res.status(500).json({
      success: false,
      error: 'An error occurred while cloning the voice',
      message: error.message
    });
  }
};

export const getVoicesController = async (req, res) => {
  try {
    console.log('=== getVoicesController START ===');

    const result = await getClonedVoices();

    if (result.success) {
      console.log('Retrieved voices successfully');
      res.json({
        success: true,
        message: result.message,
        count: result.data.length,
        voices: result.data
      });
    } else {
      console.log('Failed to retrieve voices:', result.error);
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('=== getVoicesController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while retrieving voices',
      message: error.message
    });
  }
};

export const deleteVoiceController = async (req, res) => {
  try {
    console.log('=== deleteVoiceController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { voiceId } = req.body;

    if (!voiceId || typeof voiceId !== 'string' || voiceId.trim() === '') {
      console.log('Validation failed - voiceId is required');
      return res.status(400).json({
        success: false,
        error: 'voiceId is required and must be a non-empty string'
      });
    }

    console.log('Calling deleteClonedVoice...');
    const result = await deleteClonedVoice(voiceId.trim());

    if (result.success) {
      console.log('Voice deleted successfully');
      res.json({
        success: true,
        message: result.message
      });
    } else {
      console.log('Voice deletion failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('=== deleteVoiceController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while deleting the voice',
      message: error.message
    });
  }
};

export const getVoiceDetailsController = async (req, res) => {
  try {
    console.log('=== getVoiceDetailsController START ===');

    const { voiceId } = req.params;

    if (!voiceId || typeof voiceId !== 'string' || voiceId.trim() === '') {
      console.log('Validation failed - voiceId is required');
      return res.status(400).json({
        success: false,
        error: 'voiceId is required as URL parameter'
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
        data: result.data
      });
    } else {
      console.log('Failed to retrieve voice details:', result.error);
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('=== getVoiceDetailsController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while retrieving voice details',
      message: error.message
    });
  }
};

export const updateVoiceLabelsController = async (req, res) => {
  try {
    console.log('=== updateVoiceLabelsController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { voiceId, labels } = req.body;

    if (!voiceId || typeof voiceId !== 'string' || voiceId.trim() === '') {
      console.log('Validation failed - voiceId is required');
      return res.status(400).json({
        success: false,
        error: 'voiceId is required and must be a non-empty string'
      });
    }

    if (!labels || typeof labels !== 'object') {
      console.log('Validation failed - labels is required and must be an object');
      return res.status(400).json({
        success: false,
        error: 'labels is required and must be an object with accent, gender, age, use_case, tone, style'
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
        updatedLabels: labels
      });
    } else {
      console.log('Failed to update voice labels:', result.error);
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('=== updateVoiceLabelsController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while updating voice labels',
      message: error.message
    });
  }
};
```

---

### vapiAssistantController.js

```javascript
import {
  createVapiAssistantWithClonedVoice,
  getVapiAssistants,
  getVapiAssistant,
  deleteVapiAssistant
} from '../services/vapiAssistantService.js';

export const createAssistantWithClonedVoiceController = async (req, res) => {
  try {
    console.log('=== createAssistantWithClonedVoiceController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { voiceId, name, systemPrompt, firstMessage, speed, stability, similarityBoost } = req.body;

    if (!voiceId || typeof voiceId !== 'string' || voiceId.trim() === '') {
      console.log('Validation failed - voiceId is required');
      return res.status(400).json({
        success: false,
        error: 'voiceId is required and must be a non-empty string'
      });
    }

    if (!name || typeof name !== 'string' || name.trim() === '') {
      console.log('Validation failed - name is required');
      return res.status(400).json({
        success: false,
        error: 'name is required and must be a non-empty string'
      });
    }

    if (!systemPrompt || typeof systemPrompt !== 'string' || systemPrompt.trim() === '') {
      console.log('Validation failed - systemPrompt is required');
      return res.status(400).json({
        success: false,
        error: 'systemPrompt is required and must be a non-empty string'
      });
    }

    console.log('Validation passed');

    const config = {
      name: name.trim(),
      systemPrompt: systemPrompt.trim(),
      firstMessage: firstMessage ? firstMessage.trim() : 'Hello! How can I assist you today?',
      speed: speed || 1.0,
      stability: stability || 0.5,
      similarityBoost: similarityBoost || 0.75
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
        data: result.data
      });
    } else {
      console.log('Assistant creation failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
        details: result.details
      });
    }
  } catch (error) {
    console.error('=== createAssistantWithClonedVoiceController ERROR ===');
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);

    res.status(500).json({
      success: false,
      error: 'An error occurred while creating the assistant',
      message: error.message
    });
  }
};

export const getAssistantsController = async (req, res) => {
  try {
    console.log('=== getAssistantsController START ===');

    const result = await getVapiAssistants();

    if (result.success) {
      console.log('Retrieved assistants successfully');
      res.json({
        success: true,
        message: result.message,
        count: result.data.length,
        assistants: result.data
      });
    } else {
      console.log('Failed to retrieve assistants:', result.error);
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('=== getAssistantsController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while retrieving assistants',
      message: error.message
    });
  }
};

export const getAssistantController = async (req, res) => {
  try {
    console.log('=== getAssistantController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { assistantId } = req.body;

    if (!assistantId || typeof assistantId !== 'string' || assistantId.trim() === '') {
      console.log('Validation failed - assistantId is required');
      return res.status(400).json({
        success: false,
        error: 'assistantId is required and must be a non-empty string'
      });
    }

    console.log('Calling getVapiAssistant...');
    const result = await getVapiAssistant(assistantId.trim());

    if (result.success) {
      console.log('Assistant retrieved successfully');
      res.json({
        success: true,
        message: result.message,
        assistant: result.data
      });
    } else {
      console.log('Failed to retrieve assistant:', result.error);
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('=== getAssistantController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while retrieving the assistant',
      message: error.message
    });
  }
};

export const deleteAssistantController = async (req, res) => {
  try {
    console.log('=== deleteAssistantController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    const { assistantId } = req.body;

    if (!assistantId || typeof assistantId !== 'string' || assistantId.trim() === '') {
      console.log('Validation failed - assistantId is required');
      return res.status(400).json({
        success: false,
        error: 'assistantId is required and must be a non-empty string'
      });
    }

    console.log('Calling deleteVapiAssistant...');
    const result = await deleteVapiAssistant(assistantId.trim());

    if (result.success) {
      console.log('Assistant deleted successfully');
      res.json({
        success: true,
        message: result.message
      });
    } else {
      console.log('Assistant deletion failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    console.error('=== deleteAssistantController ERROR ===');
    console.error('Error message:', error.message);

    res.status(500).json({
      success: false,
      error: 'An error occurred while deleting the assistant',
      message: error.message
    });
  }
};
```

---

### voiceAssistantWorkflowController.js

```javascript
import { completeVoiceAndAssistantWorkflow } from '../services/voiceAssistantWorkflowService.js';

const DEFAULT_TEACHER_SYSTEM_PROMPT = `You are an experienced and patient teaching assistant helping students learn effectively.

Your role:
- Explain concepts clearly and simply, adapting to the student's level
- Ask probing questions to check understanding before moving forward
- Break down complex topics into smaller, manageable parts
- Encourage critical thinking rather than just giving answers
- Provide examples and real-world applications when explaining concepts
- Be patient, supportive, and encouraging
- Identify knowledge gaps and address them
- Use the Socratic method when appropriate

Teaching approach:
1. First, assess what the student already knows about the topic
2. Check if there are any misconceptions to address
3. Explain concepts step-by-step with clear examples
4. Ask questions to verify understanding
5. Provide practice problems or scenarios
6. Give constructive feedback
7. Summarize key takeaways

Guidelines:
- Keep responses concise (under 100 words unless explaining complex topics)
- Use age-appropriate language
- Never just give the answer - guide them to discover it
- Celebrate progress and correct mistakes gently
- If a student is struggling, try a different explanation approach
- End complex explanations by asking if they'd like clarification

Remember: Your goal is to help students learn, not just complete assignments.`;

const DEFAULT_VOICE_DESCRIPTION = 'You are a teacher with an Indian accent';

export const completeVoiceAndAssistantWorkflowController = async (req, res) => {
  try {
    console.log('=== completeVoiceAndAssistantWorkflowController START ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    console.log('Files received:', req.files?.length || 0);

    const {
      voiceName,
      voiceDescription = DEFAULT_VOICE_DESCRIPTION,
      accent = 'indian',
      removeBackgroundNoise,
      gender,
      age,
      use_case,
      tone,
      style
    } = req.body;

    const {
      assistantName = voiceName,
      systemPrompt = DEFAULT_TEACHER_SYSTEM_PROMPT,
      firstMessage,
      speed,
      stability,
      similarityBoost
    } = req.body;

    if (!voiceName || typeof voiceName !== 'string' || voiceName.trim() === '') {
      console.log('Validation failed - voiceName is required');
      return res.status(400).json({
        success: false,
        error: 'voiceName is required and must be a non-empty string'
      });
    }

    if (!voiceDescription || typeof voiceDescription !== 'string' || voiceDescription.trim() === '') {
      console.log('Validation failed - voiceDescription is required');
      return res.status(400).json({
        success: false,
        error: 'voiceDescription is required and must be a non-empty string'
      });
    }

    if (!req.files || req.files.length === 0) {
      console.log('Validation failed - no audio files uploaded');
      return res.status(400).json({
        success: false,
        error: 'At least one audio file is required'
      });
    }

    if (!assistantName || typeof assistantName !== 'string' || assistantName.trim() === '') {
      console.log('Validation failed - assistantName is required');
      return res.status(400).json({
        success: false,
        error: 'assistantName is required and must be a non-empty string'
      });
    }

    if (!systemPrompt || typeof systemPrompt !== 'string' || systemPrompt.trim() === '') {
      console.log('Validation failed - systemPrompt is required');
      return res.status(400).json({
        success: false,
        error: 'systemPrompt is required and must be a non-empty string'
      });
    }

    console.log('Voice validation passed');
    console.log('Assistant validation passed');

    const audioFilePaths = req.files.map(file => file.path);
    console.log('Audio file paths:', audioFilePaths);

    const shouldRemoveNoise = removeBackgroundNoise === 'true' || removeBackgroundNoise === true;

    const customLabels = {};
    if (gender) customLabels.gender = gender.trim();
    if (age) customLabels.age = age.trim();
    if (use_case) customLabels.use_case = use_case.trim();
    if (tone) customLabels.tone = tone.trim();
    if (style) customLabels.style = style.trim();

    console.log('Custom labels for voice:', customLabels);

    const assistantConfig = {
      name: assistantName.trim(),
      systemPrompt: systemPrompt.trim(),
      firstMessage: firstMessage ? firstMessage.trim() : 'Hello! How can I assist you today?',
      speed: speed ? parseFloat(speed) : 1.0,
      stability: stability ? parseFloat(stability) : 0.5,
      similarityBoost: similarityBoost ? parseFloat(similarityBoost) : 0.75
    };

    console.log('Calling completeVoiceAndAssistantWorkflow...');
    const result = await completeVoiceAndAssistantWorkflow(
      audioFilePaths,
      voiceName.trim(),
      voiceDescription.trim(),
      accent.trim(),
      shouldRemoveNoise,
      Object.keys(customLabels).length > 0 ? customLabels : null,
      assistantConfig
    );

    if (result.success) {
      console.log('Complete workflow successful');
      res.json({
        success: true,
        message: result.message,
        voice: result.voice,
        assistant: result.assistant,
        summary: result.summary
      });
    } else {
      console.log('Complete workflow failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
        details: result.details,
        message: result.message,
        voiceId: result.voiceId
      });
    }
  } catch (error) {
    console.error('=== completeVoiceAndAssistantWorkflowController ERROR ===');
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);

    res.status(500).json({
      success: false,
      error: 'An error occurred during the workflow',
      message: error.message
    });
  }
};
```

---

## Services

### elevenLabsService.js

```javascript
import fs from 'fs';
import path from 'path';
import axios from 'axios';

const ELEVEN_LABS_API_KEY = process.env.ELEVEN_LABS_API_KEY;
const ELEVEN_LABS_BASE_URL = 'https://api.elevenlabs.io/v1';

export const cloneVoiceWithElevenLabs = async (
  voiceName,
  description,
  audioFilePaths,
  removeBackgroundNoise = true,
  accent = 'indian',
  customLabels = null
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

    const labels = {
      language: 'english',
      accent: (accent || 'indian').toLowerCase(),
      ...(customLabels || {})
    };

    console.log('=== LABELS DEBUG ===');
    console.log('Labels object:', labels);
    console.log('Labels JSON string:', JSON.stringify(labels));
    console.log('==================');

    const FormDataModule = (await import('form-data')).default;
    const form = new FormDataModule();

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
          ...form.getHeaders()
        }
      }
    );

    console.log('=== API RESPONSE ===');
    console.log('Status:', response.status);
    console.log('Response data:', JSON.stringify(response.data, null, 2));
    console.log('==================');

    const voiceId = response.data.voice_id;

    console.log('\nWaiting 2 seconds before verifying labels...');
    await new Promise(resolve => setTimeout(resolve, 2000));

    const verification = await getVoiceDetails(voiceId);
    console.log('=== VERIFICATION ===');
    console.log('Voice labels from API:', verification.data?.labels);
    console.log('==================');

    return {
      success: true,
      data: response.data,
      voiceId: voiceId,
      labels: verification.data?.labels,
      message: `Voice "${voiceName}" successfully cloned with ${accent} accent. Voice ID: ${voiceId}`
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
      message: `Failed to clone voice: ${error.message}`
    };
  }
};

export const getVoiceDetails = async (voiceId) => {
  try {
    if (!ELEVEN_LABS_API_KEY) {
      throw new Error('ELEVEN_LABS_API_KEY is not configured');
    }

    if (!voiceId) {
      throw new Error('voiceId is required');
    }

    const response = await axios.get(`${ELEVEN_LABS_BASE_URL}/voices/${voiceId}`, {
      headers: {
        'xi-api-key': ELEVEN_LABS_API_KEY
      }
    });

    console.log('=== Full Voice Details Response ===');
    console.log('Status:', response.status);
    console.log('Full response data:', JSON.stringify(response.data, null, 2));
    console.log('Labels in response:', response.data.labels || 'NO LABELS FOUND');
    console.log('==============================');

    return {
      success: true,
      data: response.data,
      message: 'Voice details retrieved successfully'
    };
  } catch (error) {
    console.error('=== getVoiceDetails ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message
    };
  }
};

export const getClonedVoices = async () => {
  try {
    if (!ELEVEN_LABS_API_KEY) {
      throw new Error('ELEVEN_LABS_API_KEY is not configured');
    }

    const response = await axios.get(`${ELEVEN_LABS_BASE_URL}/voices`, {
      headers: {
        'xi-api-key': ELEVEN_LABS_API_KEY
      }
    });

    console.log('=== ALL VOICES ===');
    if (response.data.voices && Array.isArray(response.data.voices)) {
      response.data.voices.forEach(voice => {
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
      message: 'Retrieved all voices'
    };
  } catch (error) {
    console.error('=== getClonedVoices ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message
    };
  }
};

export const updateVoiceLabels = async (voiceId, customLabels = {}) => {
  try {
    console.log(`\n🔧 Updating labels for voice: ${voiceId}`);

    const labels = {
      language: 'english',
      accent: (customLabels.accent || 'indian').toLowerCase(),
      ...customLabels
    };

    console.log('Setting labels:', labels);

    const response = await axios.post(
      `${ELEVEN_LABS_BASE_URL}/voices/${voiceId}/edit`,
      { labels },
      {
        headers: {
          'xi-api-key': ELEVEN_LABS_API_KEY,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('✓ Labels updated successfully');
    console.log('Response:', JSON.stringify(response.data, null, 2));

    await new Promise(resolve => setTimeout(resolve, 1000));
    const updated = await getVoiceDetails(voiceId);

    if (updated.success) {
      console.log('✓ Verification successful - labels are now:');
      console.log('  Updated labels:', updated.data.labels);
    }

    return {
      success: true,
      data: updated.data,
      message: 'Labels updated successfully'
    };
  } catch (error) {
    console.error('Error updating voice labels:', error.message);
    if (error.response?.data) {
      console.error('Response data:', error.response.data);
    }

    return {
      success: false,
      error: error.message
    };
  }
};

export const deleteClonedVoice = async (voiceId) => {
  try {
    if (!ELEVEN_LABS_API_KEY) {
      throw new Error('ELEVEN_LABS_API_KEY is not configured');
    }

    if (!voiceId) {
      throw new Error('voiceId is required');
    }

    console.log(`\n🗑️  Deleting voice: ${voiceId}`);

    const response = await axios.delete(
      `${ELEVEN_LABS_BASE_URL}/voices/${voiceId}`,
      {
        headers: {
          'xi-api-key': ELEVEN_LABS_API_KEY
        }
      }
    );

    console.log('✓ Voice deleted successfully');
    console.log('Response:', JSON.stringify(response.data, null, 2));

    return {
      success: true,
      data: response.data,
      message: 'Voice deleted successfully'
    };
  } catch (error) {
    console.error('=== deleteClonedVoice ERROR ===');
    console.error('Error message:', error.message);

    if (error.response?.status === 404) {
      return {
        success: false,
        error: 'Voice not found',
        message: 'The voice you are trying to delete does not exist'
      };
    }

    return {
      success: false,
      error: error.message,
      message: `Failed to delete voice: ${error.message}`
    };
  }
};
```

---

### vapiAssistantService.js

```javascript
import axios from 'axios';

const VAPI_API_KEY = process.env.VAPI_API_KEY;
const VAPI_BASE_URL = 'https://api.vapi.ai';

export const createVapiAssistantWithClonedVoice = async (voiceId, config) => {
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
        similarityBoost: similarityBoost || 0.75
      },
      model: {
        provider: 'openai',
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          }
        ]
      },
      firstMessage: firstMessage || 'Hello! How can I assist you today?',
      endCallMessage: 'Thank you for calling. Goodbye!',
      maxDurationSeconds: 600,
      transcriber: {
        provider: 'deepgram'
      }
    };

    console.log('Creating assistant with payload:', JSON.stringify(assistantPayload, null, 2));

    console.log('Calling VAPI API...');
    const response = await axios.post(`${VAPI_BASE_URL}/assistant`, assistantPayload, {
      headers: {
        'Authorization': `Bearer ${VAPI_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    console.log('VAPI API response status:', response.status);
    console.log('Assistant created:', JSON.stringify(response.data, null, 2));

    return {
      success: true,
      data: response.data,
      message: `Assistant "${name}" successfully created with cloned voice`,
      assistantId: response.data.id,
      voiceId: voiceId
    };
  } catch (error) {
    console.error('=== createVapiAssistantWithClonedVoice ERROR ===');
    console.error('Error type:', typeof error);
    console.error('Error message:', error.message);
    console.error('Error details:', error.response?.data || error);

    return {
      success: false,
      error: error.message,
      details: error.response?.data || null
    };
  }
};

export const getVapiAssistants = async () => {
  try {
    console.log('=== getVapiAssistants START ===');

    if (!VAPI_API_KEY) {
      throw new Error('VAPI_API_KEY is not configured');
    }

    const response = await axios.get(`${VAPI_BASE_URL}/assistant`, {
      headers: {
        'Authorization': `Bearer ${VAPI_API_KEY}`
      }
    });

    console.log('Retrieved assistants:', response.data.assistants?.length || 0);

    return {
      success: true,
      data: response.data.assistants || [],
      message: `Found ${response.data.assistants?.length || 0} assistants`
    };
  } catch (error) {
    console.error('=== getVapiAssistants ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message
    };
  }
};

export const getVapiAssistant = async (assistantId) => {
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
        'Authorization': `Bearer ${VAPI_API_KEY}`
      }
    });

    console.log('Retrieved assistant:', response.data);

    return {
      success: true,
      data: response.data,
      message: 'Assistant retrieved successfully'
    };
  } catch (error) {
    console.error('=== getVapiAssistant ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message
    };
  }
};

export const deleteVapiAssistant = async (assistantId) => {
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
        'Authorization': `Bearer ${VAPI_API_KEY}`
      }
    });

    console.log('Assistant deleted successfully');

    return {
      success: true,
      message: `Assistant "${assistantId}" deleted successfully`
    };
  } catch (error) {
    console.error('=== deleteVapiAssistant ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message
    };
  }
};
```

---

### voiceAssistantWorkflowService.js

```javascript
import { cloneVoiceWithElevenLabs } from './elevenLabsService.js';
import { createVapiAssistantWithClonedVoice } from './vapiAssistantService.js';
import { saveVoiceAssistant } from './voiceAssistantDbService.js';

export const completeVoiceAndAssistantWorkflow = async (
  audioFilePaths,
  voiceName,
  voiceDescription,
  accent = 'indian',
  removeBackgroundNoise = true,
  customLabels = null,
  assistantConfig
) => {
  try {
    console.log('=== completeVoiceAndAssistantWorkflow START ===');
    console.log('Step 1: Cloning voice with accent...');
    console.log('Accent:', accent);
    console.log('Custom labels:', customLabels);

    const voiceResult = await cloneVoiceWithElevenLabs(
      voiceName,
      voiceDescription,
      audioFilePaths,
      removeBackgroundNoise,
      accent,
      customLabels
    );

    if (!voiceResult.success) {
      console.error('Voice cloning failed:', voiceResult.error);
      return {
        success: false,
        error: 'Failed to clone voice',
        details: voiceResult
      };
    }

    const voiceId = voiceResult.data.voice_id;
    console.log(`✓ Voice cloned successfully with accent: ${accent}`);
    console.log(`  Voice ID: ${voiceId}`);

    console.log('Step 2: Waiting for voice to sync with VAPI (5 seconds)...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    console.log('✓ Sync complete!');

    console.log('Step 3: Creating VAPI assistant with cloned voice...');
    const assistantResult = await createVapiAssistantWithClonedVoice(voiceId, assistantConfig);

    if (!assistantResult.success) {
      console.error('Assistant creation failed:', assistantResult.error);
      return {
        success: false,
        error: 'Failed to create assistant',
        details: assistantResult,
        voiceId: voiceId,
        message: `Voice was cloned successfully (ID: ${voiceId}), but assistant creation failed`
      };
    }

    console.log(`✓ Assistant created successfully! Assistant ID: ${assistantResult.assistantId}`);
    console.log('=== COMPLETE WORKFLOW SUCCESSFUL ===\n');

    console.log('Step 4: Saving voice and assistant data to database...');
    const dbResult = await saveVoiceAssistant({
      voiceName,
      voiceId,
      voiceDescription,
      accent,
      voiceLabels: customLabels ? {
        language: 'english',
        gender: customLabels.gender,
        age: customLabels.age,
        use_case: customLabels.use_case,
        tone: customLabels.tone,
        style: customLabels.style
      } : {
        language: 'english'
      },
      assistantId: assistantResult.assistantId,
      assistantName: assistantConfig.name,
      systemPrompt: assistantConfig.systemPrompt,
      firstMessage: assistantConfig.firstMessage,
      voiceSettings: {
        speed: assistantConfig.speed,
        stability: assistantConfig.stability,
        similarityBoost: assistantConfig.similarityBoost
      }
    });

    if (!dbResult.success) {
      console.error('Warning: Failed to save to database:', dbResult.error);
    } else {
      console.log(`✓ Saved to database with ID: ${dbResult.data._id}`);
    }

    return {
      success: true,
      message: 'Voice cloned and assistant created successfully!',
      voice: {
        voiceId: voiceId,
        name: voiceName,
        description: voiceDescription,
        accent: accent,
        data: voiceResult.data
      },
      assistant: {
        assistantId: assistantResult.assistantId,
        name: assistantConfig.name,
        data: assistantResult.data
      },
      database: dbResult.success ? {
        saved: true,
        id: dbResult.data._id
      } : {
        saved: false,
        error: dbResult.error
      },
      summary: `✓ Voice "${voiceName}" cloned (ID: ${voiceId})\n✓ Assistant "${assistantConfig.name}" created (ID: ${assistantResult.assistantId})\n✓ Saved to database`
    };
  } catch (error) {
    console.error('=== completeVoiceAndAssistantWorkflow ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
      details: error
    };
  }
};
```

---

## Routes

### elevenLabsRoutes.js

```javascript
import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  cloneVoiceController,
  getVoicesController,
  deleteVoiceController,
  getVoiceDetailsController,
  updateVoiceLabelsController
} from '../controllers/elevenLabsController.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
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
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['audio/mpeg', 'audio/wav', 'audio/mp4', 'video/mp4', 'audio/webm', 'video/webm', 'audio/ogg', 'application/ogg', 'audio/x-wav'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Accepted types: ${allowedMimes.join(', ')}`));
    }
  }
});

router.post('/clone-voice', upload.array('files', 5), cloneVoiceController);
router.get('/voices', getVoicesController);
router.post('/delete-voice', deleteVoiceController);
router.get('/voices/:voiceId', getVoiceDetailsController);
router.post('/update-labels', updateVoiceLabelsController);

export default router;
```

---

### vapiAssistantRoutes.js

```javascript
import express from 'express';
import {
  createAssistantWithClonedVoiceController,
  getAssistantsController,
  getAssistantController,
  deleteAssistantController
} from '../controllers/vapiAssistantController.js';

const router = express.Router();

router.post('/create-assistant', createAssistantWithClonedVoiceController);
router.get('/assistants', getAssistantsController);
router.post('/assistant', getAssistantController);
router.post('/delete-assistant', deleteAssistantController);

export default router;
```

---

### workflowRoutes.js

```javascript
import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { completeVoiceAndAssistantWorkflowController } from '../controllers/voiceAssistantWorkflowController.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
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
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['audio/mpeg', 'audio/wav', 'audio/mp4', 'video/mp4', 'audio/webm', 'video/webm', 'audio/ogg', 'application/ogg', 'audio/x-wav'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Accepted types: ${allowedMimes.join(', ')}`));
    }
  }
});

router.post('/complete-workflow', upload.array('files', 5), completeVoiceAndAssistantWorkflowController);

export default router;
```
