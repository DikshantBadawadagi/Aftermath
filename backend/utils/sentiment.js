/**
 * Simple sentiment analysis utility
 * Classifies text as positive, negative, or neutral based on keyword matching
 */

const positiveWords = [
  'happy', 'good', 'great', 'better', 'love', 'wonderful', 'amazing', 'fantastic',
  'excellent', 'thankful', 'grateful', 'hopeful', 'calm', 'peaceful', 'relaxed',
  'confident', 'motivated', 'excited', 'proud', 'content', 'joyful', 'blessed',
  'optimistic', 'strong', 'improving', 'progress', 'smile', 'laugh', 'enjoy',
  'comfortable', 'safe', 'supported', 'understood', 'relief', 'okay', 'fine',
];

const negativeWords = [
  'sad', 'bad', 'terrible', 'worse', 'hate', 'awful', 'horrible', 'depressed',
  'anxious', 'worried', 'scared', 'afraid', 'angry', 'frustrated', 'hopeless',
  'lonely', 'stressed', 'overwhelmed', 'tired', 'exhausted', 'hurt', 'pain',
  'cry', 'suicide', 'die', 'kill', 'worthless', 'useless', 'helpless', 'lost',
  'confused', 'numb', 'empty', 'broken', 'panic', 'fear', 'guilt', 'shame',
  'regret', 'suffering', 'miserable', 'struggling',
];

/**
 * Analyze sentiment of a text message
 * @param {string} text - The text to analyze
 * @returns {string} "positive", "negative", or "neutral"
 */
function analyzeSentiment(text) {
  if (!text || typeof text !== 'string') return 'neutral';

  const words = text.toLowerCase().split(/\s+/);
  let positiveCount = 0;
  let negativeCount = 0;

  for (const word of words) {
    const cleaned = word.replace(/[^a-z]/g, '');
    if (positiveWords.includes(cleaned)) positiveCount++;
    if (negativeWords.includes(cleaned)) negativeCount++;
  }

  if (positiveCount > negativeCount) return 'positive';
  if (negativeCount > positiveCount) return 'negative';
  return 'neutral';
}

module.exports = { analyzeSentiment };
