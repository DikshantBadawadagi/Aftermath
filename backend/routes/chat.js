const express = require('express');
const { getEmbedding, chat, chatStream, checkOllamaHealth } = require('../services/ollama.js');
const { querySimilarChunks, isBookProcessed } = require('../services/vectorstore.js');

const router = express.Router();

/**
 * POST /api/chat
 * Body: {
 *   book_id: "84",
 *   question: "What does this mean?",
 *   selected_text: "It was the best of times...",  // optional, highlighted text
 *   chapter_context: "Chapter 1",                  // optional hint
 *   stream: false                                  // optional, stream response
 * }
 */
router.post('/', async (req, res, next) => {
  try {
    const {
      book_id,
      question,
      selected_text = '',
      stream = false,
    } = req.body;

    if (!book_id) return res.status(400).json({ error: 'book_id is required' });
    if (!question) return res.status(400).json({ error: 'question is required' });

    // Check book is processed
    const processed = await isBookProcessed(String(book_id));
    if (!processed) {
      return res.status(400).json({
        error: 'Book not processed yet. POST /api/library/process first.',
      });
    }

    // Build query text: combine selected text + question for better retrieval
    const queryText = selected_text
      ? `${selected_text}\n\n${question}`
      : question;

    // Embed the query
    const queryEmbedding = await getEmbedding(queryText);

    // Retrieve relevant chunks from this book
    const relevantChunks = await querySimilarChunks(queryEmbedding, String(book_id), 5);

    if (!relevantChunks.length) {
      return res.status(404).json({ error: 'No relevant content found for this query' });
    }

    // Build context string
    const context = relevantChunks
      .map((c, i) => `[${c.metadata.chapter_title}]\n${c.text}`)
      .join('\n\n---\n\n');

    // Build system prompt
    const systemPrompt = buildSystemPrompt(selected_text);

    // Build user message
    const userMessage = buildUserMessage(question, selected_text, context);

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ];

    // Stream or regular response
    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      // Send retrieved chunks metadata first
      res.write(`data: ${JSON.stringify({ type: 'context', chunks: relevantChunks.map(c => ({
        chapter: c.metadata.chapter_title,
        distance: c.distance,
      })) })}\n\n`);

      await chatStream(messages, (chunk) => {
        res.write(`data: ${JSON.stringify({ type: 'token', content: chunk })}\n\n`);
      });

      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      res.end();
    } else {
      const answer = await chat(messages);

      res.json({
        answer,
        sources: relevantChunks.map((c) => ({
          chapter: c.metadata.chapter_title,
          chapter_index: c.metadata.chapter_index,
          chunk_index: c.metadata.chunk_index,
          excerpt: c.text.substring(0, 150) + '...',
          relevance_score: 1 - c.distance, // distance to similarity
        })),
        query: question,
        selected_text: selected_text || null,
      });
    }
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/chat/explain
 * Simpler endpoint specifically for "explain this passage"
 * Body: { book_id, selected_text }
 */
router.post('/explain', async (req, res, next) => {
  try {
    const { book_id, selected_text } = req.body;
    if (!book_id) return res.status(400).json({ error: 'book_id is required' });
    if (!selected_text) return res.status(400).json({ error: 'selected_text is required' });

    // Forward to main chat with a default question
    req.body.question = 'Please explain this passage in simple terms. Include relevant context from the book.';
    req.body.stream = false;

    // Reuse the main handler logic
    return router.handle(
      { ...req, url: '/', method: 'POST', path: '/' },
      res,
      next
    );
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/chat/solve
 * For math problems or technical content
 * Body: { book_id, selected_text, problem_type: 'math'|'diagram'|'general' }
 */
router.post('/solve', async (req, res, next) => {
  try {
    const { book_id, selected_text, problem_type = 'general' } = req.body;
    if (!book_id) return res.status(400).json({ error: 'book_id is required' });
    if (!selected_text) return res.status(400).json({ error: 'selected_text is required' });

    const questionMap = {
      math: 'Solve this problem step by step, showing all working. If it references variables or concepts from the book, explain those too.',
      diagram: 'Describe and explain what this diagram or figure represents. Break down each component and explain the relationships shown.',
      general: 'Explain this content in detail. If there are technical terms, define them.',
    };

    const processed = await isBookProcessed(String(book_id));
    if (!processed) {
      return res.status(400).json({ error: 'Book not processed yet' });
    }

    const queryText = `${selected_text}\n\n${questionMap[problem_type]}`;
    const queryEmbedding = await getEmbedding(queryText);
    const relevantChunks = await querySimilarChunks(queryEmbedding, String(book_id), 5);

    const context = relevantChunks
      .map((c) => `[${c.metadata.chapter_title}]\n${c.text}`)
      .join('\n\n---\n\n');

    const messages = [
      {
        role: 'system',
        content: `You are an expert tutor and academic assistant. You have deep knowledge of mathematics, science, literature, and all academic subjects. When solving problems, always show your work step by step. When explaining concepts, use analogies and examples. Be thorough but clear.`,
      },
      {
        role: 'user',
        content: `Here is relevant context from the book:\n\n${context}\n\n---\n\nNow, here is the content I need help with:\n\n"${selected_text}"\n\n${questionMap[problem_type]}`,
      },
    ];

    const answer = await chat(messages, { temperature: 0.3, max_tokens: 2048 });

    res.json({
      answer,
      problem_type,
      sources: relevantChunks.map((c) => ({
        chapter: c.metadata.chapter_title,
        excerpt: c.text.substring(0, 150) + '...',
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/chat/health
 * Check if Ollama is reachable
 */
router.get('/health', async (req, res, next) => {
  try {
    const health = await checkOllamaHealth();
    res.json(health);
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Prompt builders
// ---------------------------------------------------------------------------

function buildSystemPrompt(hasSelectedText) {
  return `You are an intelligent reading assistant embedded in a digital library. Your role is to help readers understand books deeply.

${hasSelectedText ? 'The user has highlighted a specific passage and needs help understanding it.' : 'The user is asking a question about the book.'}

Guidelines:
- Use the provided context from the book to ground your answer
- If explaining a concept, use examples and analogies
- If solving a math or science problem, show step-by-step working
- If the selected text references something unclear, explain the background
- Be thorough but conversational - like a knowledgeable tutor
- If the answer isn't in the provided context, say so and give your best general explanation
- Always reference specific parts of the book when possible`;
}

function buildUserMessage(question, selectedText, context) {
  let msg = `Here is relevant context retrieved from the book:\n\n${context}\n\n---\n\n`;

  if (selectedText) {
    msg += `The reader has highlighted this passage:\n\n"${selectedText}"\n\n`;
  }

  msg += `Question: ${question}`;
  return msg;
}

module.exports = router;