const { ChromaClient } = require('chromadb');
require('dotenv').config();

const COLLECTION_NAME = 'book_chunks';
const MAX_RETRIES = 3;
const RETRY_DELAY = 3000;

let client = null;
let collection = null;

/**
 * Initialize ChromaDB connection and get/create collection
 */
async function initChroma() {
  client = new ChromaClient({
    path: 'https://api.trychroma.com',
    auth: {
      provider: 'token',
      credentials: process.env.CHROMA_API_KEY,
      tokenHeaderType: 'X-Chroma-Token',
    },
    tenant: process.env.CHROMA_TENANT,
    database: process.env.CHROMA_DATABASE,
  });

  // Heartbeat check
  await client.heartbeat();

  collection = await client.getOrCreateCollection({
    name: COLLECTION_NAME,
    metadata: { description: 'Book chunks with embeddings for RAG' },
  });

  console.log(`📦 ChromaDB Cloud collection "${COLLECTION_NAME}" ready`);
  return collection;
}

/**
 * Get the collection (init if needed) with retry logic
 */
async function getCollection() {
  if (collection) return collection;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await initChroma();
      return collection;
    } catch (err) {
      console.warn(`⚠️  ChromaDB connect attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}`);
      if (attempt < MAX_RETRIES) {
        await new Promise(res => setTimeout(res, RETRY_DELAY * attempt));
      } else {
        throw new Error(`ChromaDB unavailable after ${MAX_RETRIES} attempts: ${err.message}`);
      }
    }
  }
}

/**
 * Store chunks with their embeddings into ChromaDB
 * @param {Array} chunks - array of chunk objects
 * @param {number[][]} embeddings - parallel array of embedding vectors
 */
async function storeChunks(chunks, embeddings) {
  const col = await getCollection();

  // ChromaDB accepts batches
  const ids = chunks.map((c) => c.id);
  const documents = chunks.map((c) => c.text);
  const metadatas = chunks.map((c) => ({
    book_id: c.book_id,
    book_title: c.book_title,
    book_authors: c.book_authors,
    chapter_index: c.chapter_index,
    chapter_title: c.chapter_title,
    chunk_index: c.chunk_index,
    global_chunk_index: c.global_chunk_index,
    word_count: c.word_count,
  }));

  // ChromaDB has a limit per upsert, batch in 100s
  const batchSize = 100;
  for (let i = 0; i < ids.length; i += batchSize) {
    await col.upsert({
      ids: ids.slice(i, i + batchSize),
      embeddings: embeddings.slice(i, i + batchSize),
      documents: documents.slice(i, i + batchSize),
      metadatas: metadatas.slice(i, i + batchSize),
    });
    console.log(`  Stored chunks ${i + 1}-${Math.min(i + batchSize, ids.length)} / ${ids.length}`);
  }
}

/**
 * Query for similar chunks to a given embedding
 * @param {number[]} queryEmbedding
 * @param {string} bookId - filter to specific book
 * @param {number} nResults - how many chunks to return
 */
async function querySimilarChunks(queryEmbedding, bookId, nResults = 5) {
  const col = await getCollection();

  const results = await col.query({
    queryEmbeddings: [queryEmbedding],
    nResults,
    where: bookId ? { book_id: bookId } : undefined,
  });

  if (!results.ids[0]?.length) return [];

  return results.ids[0].map((id, i) => ({
    id,
    text: results.documents[0][i],
    metadata: results.metadatas[0][i],
    distance: results.distances[0][i],
  }));
}

/**
 * Check if a book is already processed (has chunks stored)
 * @param {string} bookId
 */
async function isBookProcessed(bookId) {
  const col = await getCollection();

  const results = await col.get({
    where: { book_id: String(bookId) },
    limit: 1,
  });

  return results.ids.length > 0;
}

/**
 * Get stats for a book (chunk count etc)
 * @param {string} bookId
 */
async function getBookStats(bookId) {
  const col = await getCollection();

  const results = await col.get({
    where: { book_id: String(bookId) },
  });

  if (!results.ids.length) return null;

  const chapters = [...new Set(results.metadatas.map((m) => m.chapter_title))];

  return {
    book_id: bookId,
    total_chunks: results.ids.length,
    chapters: chapters.length,
    chapter_list: chapters,
  };
}

/**
 * Delete all chunks for a book
 * @param {string} bookId
 */
async function deleteBookChunks(bookId) {
  const col = await getCollection();

  // Get all ids for this book first
  const results = await col.get({ where: { book_id: String(bookId) } });
  if (results.ids.length) {
    await col.delete({ ids: results.ids });
  }

  return results.ids.length;
}

/**
 * Get overall collection stats
 */
async function getCollectionStats() {
  const col = await getCollection();
  const count = await col.count();
  return { total_chunks: count, collection: COLLECTION_NAME };
}

/**
 * List processed books from stored chunk metadata
 */
async function listProcessedBooks() {
  const col = await getCollection();
  const results = await col.get({ include: ["metadatas"] });

  const byBook = new Map();
  const metadatas = results?.metadatas ?? [];

  for (const metadata of metadatas) {
    const bookId = String(metadata?.book_id ?? "");
    if (!bookId) continue;

    if (!byBook.has(bookId)) {
      byBook.set(bookId, {
        book_id: bookId,
        book_title: metadata?.book_title ?? `Book #${bookId}`,
        book_authors: metadata?.book_authors ?? '',
        total_chunks: 0,
      });
    }

    byBook.get(bookId).total_chunks += 1;
  }

  return Array.from(byBook.values()).map((book) => ({
    ...book,
    authors: String(book.book_authors || '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => ({ name })),
  }));
}

module.exports = {
  initChroma,
  storeChunks,
  querySimilarChunks,
  isBookProcessed,
  getBookStats,
  deleteBookChunks,
  getCollectionStats,
  listProcessedBooks,
};