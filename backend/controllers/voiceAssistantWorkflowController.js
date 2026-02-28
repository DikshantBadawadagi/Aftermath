const { completeVoiceAndAssistantWorkflow } = require('../services/voiceAssistantWorkflowService');
const path = require('path');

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

const completeVoiceAndAssistantWorkflowController = async (req, res) => {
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
      style,
    } = req.body;

    const {
      assistantName = voiceName,
      systemPrompt = DEFAULT_TEACHER_SYSTEM_PROMPT,
      firstMessage,
      speed,
      stability,
      similarityBoost,
      phoneNumber,
      patientName,
      audioFilePath, // path to already-extracted audio on server (e.g. uploads/audio/xxx.mp3)
    } = req.body;

    if (!voiceName || typeof voiceName !== 'string' || voiceName.trim() === '') {
      console.log('Validation failed - voiceName is required');
      return res.status(400).json({
        success: false,
        error: 'voiceName is required and must be a non-empty string',
      });
    }

    if (!voiceDescription || typeof voiceDescription !== 'string' || voiceDescription.trim() === '') {
      console.log('Validation failed - voiceDescription is required');
      return res.status(400).json({
        success: false,
        error: 'voiceDescription is required and must be a non-empty string',
      });
    }

    // Accept either uploaded files OR an audioFilePath pointing to existing file
    const hasUploadedFiles = req.files && req.files.length > 0;
    const hasAudioFilePath = audioFilePath && typeof audioFilePath === 'string' && audioFilePath.trim() !== '';

    if (!hasUploadedFiles && !hasAudioFilePath) {
      console.log('Validation failed - no audio files uploaded and no audioFilePath');
      return res.status(400).json({
        success: false,
        error: 'Either upload audio files or provide audioFilePath of pre-extracted audio',
      });
    }

    if (!assistantName || typeof assistantName !== 'string' || assistantName.trim() === '') {
      console.log('Validation failed - assistantName is required');
      return res.status(400).json({
        success: false,
        error: 'assistantName is required and must be a non-empty string',
      });
    }

    if (!systemPrompt || typeof systemPrompt !== 'string' || systemPrompt.trim() === '') {
      console.log('Validation failed - systemPrompt is required');
      return res.status(400).json({
        success: false,
        error: 'systemPrompt is required and must be a non-empty string',
      });
    }

    console.log('Voice validation passed');
    console.log('Assistant validation passed');

    let audioFilePaths;
    if (hasUploadedFiles) {
      audioFilePaths = req.files.map((file) => file.path);
    } else {
      // Resolve audioFilePath relative to project root
      const resolvedPath = path.isAbsolute(audioFilePath.trim())
        ? audioFilePath.trim()
        : path.join(__dirname, '../..', audioFilePath.trim());
      audioFilePaths = [resolvedPath];
    }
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
      similarityBoost: similarityBoost ? parseFloat(similarityBoost) : 0.75,
    };

    // Build call config if phoneNumber is provided
    const callConfig = phoneNumber
      ? { phoneNumber: phoneNumber.trim(), patientName: patientName ? patientName.trim() : 'Student' }
      : null;

    console.log('Calling completeVoiceAndAssistantWorkflow...');
    const result = await completeVoiceAndAssistantWorkflow(
      audioFilePaths,
      voiceName.trim(),
      voiceDescription.trim(),
      accent.trim(),
      shouldRemoveNoise,
      Object.keys(customLabels).length > 0 ? customLabels : null,
      assistantConfig,
      callConfig
    );

    if (result.success) {
      console.log('Complete workflow successful');
      res.json({
        success: true,
        message: result.message,
        voice: result.voice,
        assistant: result.assistant,
        call: result.call,
        summary: result.summary,
      });
    } else {
      console.log('Complete workflow failed:', result.error);
      res.status(400).json({
        success: false,
        error: result.error,
        details: result.details,
        message: result.message,
        voiceId: result.voiceId,
      });
    }
  } catch (error) {
    console.error('=== completeVoiceAndAssistantWorkflowController ERROR ===');
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);

    res.status(500).json({
      success: false,
      error: 'An error occurred during the workflow',
      message: error.message,
    });
  }
};

module.exports = {
  completeVoiceAndAssistantWorkflowController,
};
