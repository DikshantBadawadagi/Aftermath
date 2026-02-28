const mongoose = require('mongoose');

const VoiceAssistantSchema = new mongoose.Schema(
  {
    voiceName: {
      type: String,
      required: [true, 'Voice name is required'],
      trim: true,
    },
    voiceId: {
      type: String,
      required: [true, 'Voice ID is required'],
      trim: true,
    },
    voiceDescription: {
      type: String,
      trim: true,
      default: '',
    },
    accent: {
      type: String,
      trim: true,
      default: 'indian',
    },
    voiceLabels: {
      type: Object,
      default: { language: 'english' },
    },
    assistantId: {
      type: String,
      required: [true, 'Assistant ID is required'],
      trim: true,
    },
    assistantName: {
      type: String,
      required: [true, 'Assistant name is required'],
      trim: true,
    },
    systemPrompt: {
      type: String,
      trim: true,
      default: '',
    },
    firstMessage: {
      type: String,
      trim: true,
      default: 'Hello! How can I assist you today?',
    },
    voiceSettings: {
      speed: { type: Number, default: 1.0 },
      stability: { type: Number, default: 0.5 },
      similarityBoost: { type: Number, default: 0.75 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('VoiceAssistant', VoiceAssistantSchema);
