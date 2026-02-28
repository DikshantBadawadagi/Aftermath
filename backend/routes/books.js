const express = require('express');
const { searchBooks, getBookById, getBooksBySubject, searchIndianBooks, downloadBookText } = require('../services/openlibrary.js');
const { parseEpub, parseTextBook } = require('../services/epub.js');
const { isBookProcessed, getBookStats } = require('../services/vectorstore.js');

const router = express.Router();

/**
 * GET /api/books/search?q=sherlock&page=1
 * Search books by query
 */
router.get('/search', async (req, res, next) => {
  try {
    const { q, page = 1 } = req.query;
    if (!q) return res.status(400).json({ error: 'Query parameter "q" is required' });

    const results = await searchBooks(q, Number(page));

    // Check which books are already processed
    const enriched = await Promise.all(
      results.results.map(async (book) => {
        const processed = await isBookProcessed(String(book.id)).catch(() => false);
        return { ...book, is_processed: processed };
      })
    );

    res.json({ ...results, results: enriched });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/books/indian?q=physics&page=1
 * Search specifically within Indian collections on Internet Archive
 * Covers: Digital Library of India, Hindi books, Public domain Indian texts
 */
router.get('/indian', async (req, res, next) => {
  try {
    const { q, page = 1 } = req.query;
    if (!q) return res.status(400).json({ error: 'Query parameter "q" is required' });
    const results = await searchIndianBooks(q, Number(page));
    res.json(results);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/books/subject?topic=science&page=1
 * Browse books by subject
 */
router.get('/subject', async (req, res, next) => {
  try {
    const { topic, page = 1 } = req.query;
    if (!topic) return res.status(400).json({ error: '"topic" parameter is required' });

    const results = await getBooksBySubject(topic, Number(page));
    res.json(results);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/books/:bookId/content
 * Get parsed chapters/content for the reader
 */
router.get('/:bookId/content', async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const book = await getBookById(bookId);
    const { content, format } = await downloadBookText(book);
    const chapters = format === 'epub'
      ? await parseEpub(content)
      : parseTextBook(content);
    res.json({ book_id: bookId, chapters });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/books/:id
 * Get single book metadata
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const book = await getBookById(id);

    const processed = await isBookProcessed(String(id)).catch(() => false);
    let stats = null;
    if (processed) {
      stats = await getBookStats(String(id)).catch(() => null);
    }

    res.json({ ...book, is_processed: processed, stats });
  } catch (err) {
    if (err.response?.status === 404) {
      return res.status(404).json({ error: `Book ${req.params.id} not found` });
    }
    next(err);
  }
});

module.exports = router;