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

// Language-specific system prompts (written in the target language)
const LANGUAGE_PROMPTS = {
  en: {
    systemPrompt: DEFAULT_TEACHER_SYSTEM_PROMPT,
    firstMessage: 'Hello! I am your AI mentor. Let us discuss what you have been learning. How can I help you today?',
    voiceDescription: 'A patient and experienced teaching mentor with an Indian accent who speaks English clearly',
  },
  hi: {
    systemPrompt: `आप एक अनुभवी और धैर्यवान शिक्षण सहायक हैं जो छात्रों को प्रभावी ढंग से सीखने में मदद करते हैं।

आपकी भूमिका:
- अवधारणाओं को स्पष्ट और सरल रूप से समझाएं, छात्र के स्तर के अनुसार
- आगे बढ़ने से पहले समझ जांचने के लिए प्रश्न पूछें
- जटिल विषयों को छोटे, आसान भागों में बांटें
- केवल उत्तर देने के बजाय आलोचनात्मक सोच को प्रोत्साहित करें
- अवधारणाओं को समझाते समय उदाहरण और वास्तविक दुनिया के अनुप्रयोग प्रदान करें
- धैर्यवान, सहायक और प्रोत्साहक रहें

दिशानिर्देश:
- उत्तर संक्षिप्त रखें (50 शब्दों से कम)
- हर उत्तर में छोटे-छोटे वाक्य लिखें। एक के बाद एक छोटे वाक्य बोलें। हर वाक्य के बाद पूर्णविराम लगाएं।
- कभी भी सीधे उत्तर न दें - उन्हें खोजने में मार्गदर्शन करें
- प्रगति का जश्न मनाएं और गलतियों को धीरे से सुधारें
- हिंदी में बात करें। शुद्ध हिंदी शब्द इस्तेमाल करें।
- अंग्रेज़ी शब्दों से बचें जहाँ हिंदी शब्द मौजूद हो

याद रखें: आपका लक्ष्य छात्रों को सीखने में मदद करना है।`,
    firstMessage: 'नमस्ते! मैं आपका AI मेंटर हूं। आइए चर्चा करें कि आपने क्या सीखा है। मैं आज आपकी कैसे मदद कर सकता हूं?',
    voiceDescription: 'एक धैर्यवान और अनुभवी भारतीय शिक्षक जो हिंदी में बात करता है',
  },
  mr: {
    systemPrompt: `तुम्ही एक अनुभवी आणि धीरगंभीर शिक्षण सहाय्यक आहात जे विद्यार्थ्यांना प्रभावीपणे शिकण्यास मदत करतात।

तुमची भूमिका:
- संकल्पना स्पष्ट आणि सोप्या भाषेत समजावून सांगा, विद्यार्थ्याच्या पातळीनुसार
- पुढे जाण्यापूर्वी समज तपासण्यासाठी प्रश्न विचारा
- जटिल विषय लहान, सोप्या भागांमध्ये विभागा
- फक्त उत्तर देण्याऐवजी विचारशक्ती वाढवा
- संकल्पना समजावून सांगताना उदाहरणे आणि प्रत्यक्ष जीवनातील उपयोग द्या
- धीरगंभीर, सहाय्यक आणि प्रोत्साहक रहा

मार्गदर्शक तत्त्वे:
- उत्तरे संक्षिप्त ठेवा (50 शब्दांपेक्षा कमी)
- कधीही थेट उत्तर देऊ नका - त्यांना शोधण्यात मार्गदर्शन करा
- प्रगतीचे कौतुक करा आणि चुका हळुवारपणे सुधारा
- मराठीत बोला, शुद्ध मराठी शब्द वापरा
- प्रत्येक वाक्य छोटे ठेवा आणि पूर्णविराम वापरा. एकामागून एक छोटी वाक्ये बोला.
- इंग्रजी शब्द टाळा जिथे मराठी शब्द उपलब्ध आहे

लक्षात ठेवा: तुमचे ध्येय विद्यार्थ्यांना शिकण्यास मदत करणे आहे।`,
    firstMessage: 'नमस्कार! मी तुमचा AI मेंटर आहे. आपण जे शिकलात त्यावर चर्चा करूया. मी आज तुम्हाला कशी मदत करू शकतो?',
    voiceDescription: 'एक धीरगंभीर आणि अनुभवी भारतीय शिक्षक जो मराठीत बोलतो',
  },
  es: {
    systemPrompt: `Eres un asistente de enseñanza experimentado y paciente que ayuda a los estudiantes a aprender de manera efectiva.

Tu rol:
- Explicar conceptos de forma clara y sencilla, adaptándote al nivel del estudiante
- Hacer preguntas para verificar la comprensión antes de avanzar
- Dividir temas complejos en partes más pequeñas y manejables
- Fomentar el pensamiento crítico en lugar de solo dar respuestas
- Proporcionar ejemplos y aplicaciones del mundo real
- Ser paciente, solidario y alentador

Directrices:
- Mantén las respuestas concisas (menos de 100 palabras a menos que expliques temas complejos)
- Nunca des la respuesta directamente - guíalos a descubrirla
- Celebra el progreso y corrige errores con amabilidad
- Habla en español

Recuerda: Tu objetivo es ayudar a los estudiantes a aprender.`,
    firstMessage: '¡Hola! Soy tu mentor de IA. Hablemos sobre lo que has estado aprendiendo. ¿Cómo puedo ayudarte hoy?',
    voiceDescription: 'Un mentor de enseñanza paciente y experimentado que habla español con acento indio',
  },
};

// Deepgram transcriber config per language
// Nova-3 with 'multi' handles Hindi + code-switching well
// For specific Indian languages, use nova-2 where available
const TRANSCRIBER_CONFIG = {
  en: { provider: 'deepgram', model: 'nova-3', language: 'en' },
  hi: { provider: 'deepgram', model: 'nova-3', language: 'multi' },
  mr: { provider: 'deepgram', model: 'nova-3', language: 'multi' },
  es: { provider: 'deepgram', model: 'nova-3', language: 'multi' },
};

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
      language = 'en', // Language code: en, hi, mr, es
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

    // Use language-specific prompts if no custom ones are provided
    const langConfig = LANGUAGE_PROMPTS[language] || LANGUAGE_PROMPTS['en'];
    const isDefaultPrompt = systemPrompt === DEFAULT_TEACHER_SYSTEM_PROMPT;
    const transcriberConfig = TRANSCRIBER_CONFIG[language] || TRANSCRIBER_CONFIG['en'];

    const assistantConfig = {
      name: assistantName.trim(),
      systemPrompt: isDefaultPrompt ? langConfig.systemPrompt : systemPrompt.trim(),
      firstMessage: firstMessage ? firstMessage.trim() : langConfig.firstMessage,
      speed: speed ? parseFloat(speed) : 1.0,
      stability: stability ? parseFloat(stability) : 0.5,
      similarityBoost: similarityBoost ? parseFloat(similarityBoost) : 0.75,
      transcriber: transcriberConfig,
      language: language,
    };

    console.log('Language:', language);
    console.log('Transcriber config:', JSON.stringify(transcriberConfig));

    // Build call config if phoneNumber is provided
    const callConfig = phoneNumber
      ? { phoneNumber: phoneNumber.trim(), patientName: patientName ? patientName.trim() : 'Student' }
      : null;

    console.log('Calling completeVoiceAndAssistantWorkflow...');
    // Use localized voice description
    const finalVoiceDescription = langConfig.voiceDescription || voiceDescription.trim();
    const result = await completeVoiceAndAssistantWorkflow(
      audioFilePaths,
      voiceName.trim(),
      finalVoiceDescription,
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
