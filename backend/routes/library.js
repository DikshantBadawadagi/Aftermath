const express = require('express');
const { getBookById, downloadBookText } = require('../services/openlibrary.js');
const { parseBookIntoChunks } = require('../services/epub.js');
const { getBatchEmbeddings } = require('../services/ollama.js');
const {
  storeChunks,
  isBookProcessed,
  getBookStats,
  deleteBookChunks,
  getCollectionStats,
  listProcessedBooks,
} = require('../services/vectorstore.js');

const router = express.Router();

// Track in-progress processing jobs (in-memory, fine for prototype)
const processingJobs = new Map();

/**
 * POST /api/library/process
 * Body: { book_id: 84 }
 * Downloads, parses, chunks, and embeds a book
 */
router.post('/process', async (req, res, next) => {
  try {
    console.log('📤 /api/library/process POST received');
    console.log('   Raw req.body:', req.body);
    console.log('   Raw req.body keys:', Object.keys(req.body));
    
    const { book_id, force = false } = req.body;
    console.log('   Destructured book_id:', book_id, '| type:', typeof book_id);
    console.log('   Destructured force:', force);
    
    if (!book_id) {
      console.log('❌ book_id validation failed - not provided');
      return res.status(400).json({ error: 'book_id is required' });
    }

    const bookIdStr = String(book_id);

    // Already processing?
    if (processingJobs.get(bookIdStr)?.status === 'processing') {
      return res.json({
        message: 'Book is already being processed',
        job: processingJobs.get(bookIdStr),
      });
    }

    // Already done?
    if (!force && (await isBookProcessed(bookIdStr))) {
      const stats = await getBookStats(bookIdStr);
      return res.json({
        message: 'Book already processed',
        book_id: bookIdStr,
        stats,
      });
    }

    // Start async processing, respond immediately
    const job = {
      book_id: bookIdStr,
      status: 'processing',
      started_at: new Date().toISOString(),
      progress: { stage: 'fetching_metadata', chunks_embedded: 0, total_chunks: 0 },
    };
    processingJobs.set(bookIdStr, job);

    // Fire and forget
    processBook(bookIdStr, job).catch((err) => {
      job.status = 'failed';
      job.error = err.message;
      job.finished_at = new Date().toISOString();
      console.error(`❌ Processing failed for book ${bookIdStr}:`, err.message);
    });

    res.status(202).json({
      message: 'Processing started',
      job_id: bookIdStr,
      status_url: `/api/library/status/${bookIdStr}`,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/library/status/:bookId
 * Check processing status of a book
 */
router.get('/status/:bookId', async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const job = processingJobs.get(bookId);

    if (job) {
      return res.json(job);
    }

    // Check if it exists in vector store
    const processed = await isBookProcessed(bookId);
    if (processed) {
      const stats = await getBookStats(bookId);
      return res.json({ book_id: bookId, status: 'completed', stats });
    }

    res.status(404).json({ error: 'No processing job found for this book' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/library/:bookId
 * Remove a book's chunks from the vector store
 */
router.delete('/:bookId', async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const deleted = await deleteBookChunks(bookId);
    processingJobs.delete(bookId);
    res.json({ message: `Deleted ${deleted} chunks for book ${bookId}` });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/library/stats
 * Overall vector store stats
 */
router.get('/stats', async (req, res, next) => {
  try {
    const stats = await getCollectionStats();
    const jobs = Array.from(processingJobs.values());
    res.json({ ...stats, active_jobs: jobs });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/library/books
 * List all processed books found in the vector store
 */
router.get('/books', async (req, res, next) => {
  try {
    const books = await listProcessedBooks();
    res.json({ books });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/library/:bookId/info
 * Get chunks info for a specific book
 */
router.get('/:bookId/info', async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const processed = await isBookProcessed(bookId);
    if (!processed) {
      return res.status(404).json({ error: 'Book not processed yet' });
    }
    const stats = await getBookStats(bookId);
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Internal: actual processing pipeline
// ---------------------------------------------------------------------------
async function processBook(bookIdStr, job) {
  // 1. Fetch metadata
  job.progress.stage = 'fetching_metadata';
  const book = await getBookById(bookIdStr);
  job.book_title = book.title;

  // 2. Download content
  job.progress.stage = 'downloading';
  const { content, format } = await downloadBookText(book);

  // 3. Parse into chunks
  job.progress.stage = 'parsing';
  const chunks = await parseBookIntoChunks(content, format, {
    id: bookIdStr,
    title: book.title,
    authors: book.authors,
  });

  job.progress.total_chunks = chunks.length;
  job.progress.stage = 'embedding';

  // 4. Embed all chunks
  const texts = chunks.map((c) => c.text);
  const embeddings = await getBatchEmbeddings(texts, (current, total) => {
    job.progress.chunks_embedded = current;
    job.progress.total_chunks = total;
  });

  // 5. Store in ChromaDB
  job.progress.stage = 'storing';
  await storeChunks(chunks, embeddings);

  // Done
  job.status = 'completed';
  job.finished_at = new Date().toISOString();
  job.progress.stage = 'done';

  console.log(`✅ Book "${book.title}" fully processed: ${chunks.length} chunks`);
}

module.exports = router;