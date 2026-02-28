const axios = require('axios');
const { cloneVoiceWithElevenLabs } = require('./elevenLabsService');
const { createVapiAssistantWithClonedVoice } = require('./vapiAssistantService');
const { saveVoiceAssistant } = require('./voiceAssistantDbService');

const completeVoiceAndAssistantWorkflow = async (
  audioFilePaths,
  voiceName,
  voiceDescription,
  accent = 'indian',
  removeBackgroundNoise = true,
  customLabels = null,
  assistantConfig,
  callConfig = null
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
      customLabels,
      assistantConfig.language || 'en'
    );

    if (!voiceResult.success) {
      console.error('Voice cloning failed:', voiceResult.error);
      return {
        success: false,
        error: 'Failed to clone voice',
        details: voiceResult,
      };
    }

    const voiceId = voiceResult.data.voice_id;
    console.log(`Voice cloned successfully with accent: ${accent}`);
    console.log(`  Voice ID: ${voiceId}`);

    console.log('Step 2: Waiting for voice to sync with VAPI (5 seconds)...');
    await new Promise((resolve) => setTimeout(resolve, 5000));
    console.log('Sync complete!');

    console.log('Step 3: Creating VAPI assistant with cloned voice...');
    const assistantResult = await createVapiAssistantWithClonedVoice(voiceId, assistantConfig);

    if (!assistantResult.success) {
      console.error('Assistant creation failed:', assistantResult.error);
      return {
        success: false,
        error: 'Failed to create assistant',
        details: assistantResult,
        voiceId: voiceId,
        message: `Voice was cloned successfully (ID: ${voiceId}), but assistant creation failed`,
      };
    }

    console.log(`Assistant created successfully! Assistant ID: ${assistantResult.assistantId}`);
    console.log('=== COMPLETE WORKFLOW SUCCESSFUL ===\n');

    console.log('Step 4: Saving voice and assistant data to database...');
    const langMap = { en: 'english', hi: 'hindi', mr: 'marathi', es: 'spanish' };
    const dbResult = await saveVoiceAssistant({
      voiceName,
      voiceId,
      voiceDescription,
      accent,
      voiceLabels: customLabels
        ? {
            language: langMap[assistantConfig.language] || 'english',
            gender: customLabels.gender,
            age: customLabels.age,
            use_case: customLabels.use_case,
            tone: customLabels.tone,
            style: customLabels.style,
          }
        : {
            language: langMap[assistantConfig.language] || 'english',
          },
      assistantId: assistantResult.assistantId,
      assistantName: assistantConfig.name,
      systemPrompt: assistantConfig.systemPrompt,
      firstMessage: assistantConfig.firstMessage,
      voiceSettings: {
        speed: assistantConfig.speed,
        stability: assistantConfig.stability,
        similarityBoost: assistantConfig.similarityBoost,
      },
    });

    if (!dbResult.success) {
      console.error('Warning: Failed to save to database:', dbResult.error);
    } else {
      console.log(`Saved to database with ID: ${dbResult.data._id}`);
    }

    // Step 5: Place outbound call if phoneNumber is provided
    let callResult = null;
    if (callConfig && callConfig.phoneNumber) {
      console.log('Step 5: Placing outbound call to', callConfig.phoneNumber);

      try {
        const callPayload = {
          assistantId: assistantResult.assistantId,
          customer: {
            number: callConfig.phoneNumber,
            name: callConfig.patientName || 'Student',
          },
          phoneNumber: {
            twilioAuthToken: process.env.TWILIO_AUTH_TOKEN,
            twilioAccountSid: process.env.TWILIO_ACCOUNT_SID,
            twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER,
          },
        };

        const callResponse = await axios.post('https://api.vapi.ai/call/phone', callPayload, {
          headers: {
            Authorization: `Bearer ${process.env.VAPI_API_KEY}`,
            'Content-Type': 'application/json',
          },
        });

        callResult = {
          success: true,
          callId: callResponse.data.id,
          data: callResponse.data,
        };
        console.log(`Call placed successfully! Call ID: ${callResponse.data.id}`);
      } catch (callError) {
        console.error('Call placement failed:', callError.message);
        callResult = {
          success: false,
          error: callError.message,
          details: callError.response?.data || null,
        };
      }
    } else {
      console.log('Step 5: Skipped (no phoneNumber provided)');
    }

    return {
      success: true,
      message: callResult?.success
        ? 'Voice cloned, assistant created, and call placed successfully!'
        : 'Voice cloned and assistant created successfully!',
      voice: {
        voiceId: voiceId,
        name: voiceName,
        description: voiceDescription,
        accent: accent,
        data: voiceResult.data,
      },
      assistant: {
        assistantId: assistantResult.assistantId,
        name: assistantConfig.name,
        data: assistantResult.data,
      },
      call: callResult,
      database: dbResult.success
        ? {
            saved: true,
            id: dbResult.data._id,
          }
        : {
            saved: false,
            error: dbResult.error,
          },
      summary: `Voice "${voiceName}" cloned (ID: ${voiceId})\nAssistant "${assistantConfig.name}" created (ID: ${assistantResult.assistantId})\nSaved to database${callResult?.success ? `\nCall placed (ID: ${callResult.callId})` : ''}`,
    };
  } catch (error) {
    console.error('=== completeVoiceAndAssistantWorkflow ERROR ===');
    console.error('Error message:', error.message);

    return {
      success: false,
      error: error.message,
      details: error,
    };
  }
};

module.exports = {
  completeVoiceAndAssistantWorkflow,
};
