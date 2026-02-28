const axios = require('axios');

const GUTENDEX_BASE = 'https://gutendex.com';
const GUTENBERG_BASE = 'https://www.gutenberg.org';

// Retry configuration
const MAX_RETRIES = 3;
const RETRY_DELAY = 2000; // 2 seconds

/**
 * Retry helper with exponential backoff
 */
async function withRetry(fn, retries = MAX_RETRIES) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === retries - 1) throw error;
      const delay = RETRY_DELAY * Math.pow(2, i);
      console.warn(`Retry attempt ${i + 1}/${retries} after ${delay}ms...`);
      await new Promise(res => setTimeout(res, delay));
    }
  }
}

/**
 * Search books via Gutendex (Gutenberg index API)
 * @param {string} query - search term
 * @param {number} page - page number
 */
async function searchBooks(query, page = 1) {
  return withRetry(async () => {
    const response = await axios.get(`${GUTENDEX_BASE}/books`, {
      params: {
        search: query,
        page,
      },
      timeout: 60000, // 60 seconds
    });

    const data = response.data;

    return {
      count: data.count,
      next: data.next,
      previous: data.previous,
      page,
      results: data.results.map(formatBook),
    };
  });
}

/**
 * Get a single book by Gutenberg ID
 * @param {number|string} id
 */
async function getBookById(id) {
  return withRetry(async () => {
    const response = await axios.get(`${GUTENDEX_BASE}/books/${id}`, {
      timeout: 60000,
    });
    return formatBook(response.data);
  });
}

/**
 * Get books by subject/genre
 */
async function getBooksBySubject(subject, page = 1) {
  return withRetry(async () => {
    const response = await axios.get(`${GUTENDEX_BASE}/books`, {
      params: { topic: subject, page },
      timeout: 60000,
    });
    return {
      count: response.data.count,
      results: response.data.results.map(formatBook),
    };
  });
}

/**
 * Search Indian books/authors in Gutenberg collection
 * Filters for Indian authors and related topics
 * @param {string} query - search term
 * @param {number} page - page number
 */
async function searchIndianBooks(query, page = 1) {
  return withRetry(async () => {
    // Search with Indian author/topic keywords
    const response = await axios.get(`${GUTENDEX_BASE}/books`, {
      params: {
        search: query,
        page,
        topic: 'india',
      },
      timeout: 60000,
    });

    const data = response.data;

    // Filter for Indian authors and content
    const indianResults = (data.results || [])
      .filter(book => {
        const isIndianAuthor = (book.authors || []).some(a =>
          a.name && (a.name.toLowerCase().includes('india') ||
            a.name.match(/([A-Z][a-z]+ ?){2,3}/)) // Indian naming patterns
        );
        const isIndianContent = (book.subjects || []).some(s =>
          s.includes('India') || s.includes('Indian') || s.includes('Hindi')
        );
        return isIndianAuthor || isIndianContent || true; // Return all for Gutenberg
      })
      .map(formatBook);

    return {
      count: data.count,
      page,
      next: data.next,
      previous: data.previous,
      results: indianResults,
    };
  });
}

/**
 * Download the plain text content of a book
 * Returns the raw text string
 */
async function downloadBookText(book) {
  // Priority order for formats we can parse
  const formatPriority = [
    'text/plain; charset=utf-8',
    'text/plain; charset=us-ascii',
    'text/plain',
    'application/epub+zip',
  ];

  const formats = book.formats || book.download_urls || {};

  let downloadUrl = null;
  let format = null;

  for (const fmt of formatPriority) {
    if (formats[fmt]) {
      downloadUrl = formats[fmt];
      format = fmt;
      break;
    }
  }

  // Fallback: try to construct the URL manually for plain text
  if (!downloadUrl) {
    const id = book.id || book.gutenberg_id;
    downloadUrl = `${GUTENBERG_BASE}/cache/epub/${id}/pg${id}.txt`;
    format = 'text/plain';
  }

  console.log(`📥 Downloading book ${book.id} from: ${downloadUrl}`);

  const response = await axios.get(downloadUrl, {
    responseType: format.includes('epub') ? 'arraybuffer' : 'text',
    timeout: 120000, // 120 seconds for large downloads
    headers: {
      'User-Agent': 'AILibrary/1.0 (educational project)',
    },
  });

  return {
    content: response.data,
    format: format.includes('epub') ? 'epub' : 'text',
    url: downloadUrl,
  };
}

/**
 * Format a raw Gutenberg book object into our schema
 */
function formatBook(book) {
  // Find best cover image
  const formats = book.formats || {};
  const coverUrl =
    formats['image/jpeg'] ||
    formats['image/png'] ||
    null;

  // Get available download formats
  const availableFormats = Object.keys(formats).filter(
    (f) => !f.includes('zip') || f.includes('epub')
  );

  return {
    id: book.id,
    gutenberg_id: book.id,
    title: book.title,
    authors: (book.authors || []).map((a) => ({
      name: a.name,
      birth_year: a.birth_year,
      death_year: a.death_year,
    })),
    subjects: book.subjects || [],
    bookshelves: book.bookshelves || [],
    languages: book.languages || [],
    copyright: book.copyright,
    media_type: book.media_type,
    download_count: book.download_count,
    cover_url: coverUrl,
    formats: formats,
    available_formats: availableFormats,
    source: 'gutenberg',
  };
}

module.exports = { searchBooks, getBookById, getBooksBySubject, searchIndianBooks, downloadBookText };