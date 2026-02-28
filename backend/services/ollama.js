const axios = require('axios');
require('dotenv').config();

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:7b-instruct';
const OLLAMA_EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';

const ollamaClient = axios.create({
  baseURL: OLLAMA_BASE_URL,
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Generate embedding for a single text
 * @param {string} text
 * @returns {number[]} embedding vector
 */
async function getEmbedding(text) {
  try {
    const response = await ollamaClient.post('/api/embeddings', {
      model: OLLAMA_EMBED_MODEL,
      prompt: text,
    });
    return response.data.embedding;
  } catch (err) {
    throw new Error(`Embedding failed: ${err.message}`);
  }
}

/**
 * Generate embeddings for multiple texts in batch
 * Processes sequentially to avoid overwhelming Ollama
 * @param {string[]} texts
 * @param {function} onProgress - callback(current, total)
 * @returns {number[][]}
 */
async function getBatchEmbeddings(texts, onProgress = null) {
  const embeddings = [];

  for (let i = 0; i < texts.length; i++) {
    const embedding = await getEmbedding(texts[i]);
    embeddings.push(embedding);

    if (onProgress) onProgress(i + 1, texts.length);

    // Small delay to not hammer the API
    if (i % 10 === 0 && i > 0) {
      await sleep(100);
    }
  }

  return embeddings;
}

/**
 * Chat completion (non-streaming)
 * @param {Array} messages - [{role, content}]
 * @param {object} options
 * @returns {string} response text
 */
async function chat(messages, options = {}) {
  try {
    const response = await ollamaClient.post('/api/chat', {
      model: OLLAMA_MODEL,
      messages,
      stream: false,
      options: {
        temperature: options.temperature ?? 0.7,
        top_p: options.top_p ?? 0.9,
        num_predict: options.max_tokens ?? 1024,
      },
    });
    return response.data.message.content;
  } catch (err) {
    throw new Error(`Chat failed: ${err.message}`);
  }
}

/**
 * Chat completion with streaming
 * @param {Array} messages
 * @param {function} onChunk - callback(chunkText)
 * @param {object} options
 */
async function chatStream(messages, onChunk, options = {}) {
  const response = await ollamaClient.post(
    '/api/chat',
    {
      model: OLLAMA_MODEL,
      messages,
      stream: true,
      options: {
        temperature: options.temperature ?? 0.7,
        num_predict: options.max_tokens ?? 1024,
      },
    },
    { responseType: 'stream' }
  );

  return new Promise((resolve, reject) => {
    let fullText = '';

    response.data.on('data', (chunk) => {
      const lines = chunk.toString().split('\n').filter(Boolean);
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line);
          if (parsed.message?.content) {
            fullText += parsed.message.content;
            onChunk(parsed.message.content);
          }
          if (parsed.done) resolve(fullText);
        } catch {
          // ignore parse errors on incomplete chunks
        }
      }
    });

    response.data.on('error', reject);
  });
}

/**
 * Check if Ollama is reachable
 */
async function checkOllamaHealth() {
  try {
    const response = await ollamaClient.get('/api/tags', { timeout: 5000 });
    const models = response.data.models?.map((m) => m.name) || [];
    return { online: true, models };
  } catch (err) {
    return { online: false, error: err.message };
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { getEmbedding, getBatchEmbeddings, chat, chatStream, checkOllamaHealth };