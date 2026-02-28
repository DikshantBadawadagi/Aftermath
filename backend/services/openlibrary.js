const axios = require('axios');

const IA_BASE = 'https://archive.org';

const http = axios.create({
  timeout: 20000,
  headers: { 'User-Agent': 'AILibrary/1.0 (educational project)' },
});

// ─────────────────────────────────────────────────────────────────
// URL BUILDER — IA requires fl[] repeated params
// ─────────────────────────────────────────────────────────────────
function buildIaUrl(query, fields, page = 1, rows = 20) {
  const params = new URLSearchParams();
  params.append('q', query);
  params.append('output', 'json');
  params.append('rows', String(rows));
  params.append('page', String(page));
  for (const f of fields) params.append('fl[]', f);
  params.append('sort[]', 'downloads desc');
  params.append('sort[]', '');
  params.append('sort[]', '');
  return `${IA_BASE}/advancedsearch.php?${params.toString()}`;
}

const FIELDS = ['identifier','title','creator','subject','language','year','downloads','collection'];

// ─────────────────────────────────────────────────────────────────
// SEARCH
// ─────────────────────────────────────────────────────────────────
async function searchBooks(query, page = 1) {
  const iaQuery = `(${query}) AND mediatype:texts AND !access-restricted:true`;
  const url = buildIaUrl(iaQuery, FIELDS, page);
  const response = await http.get(url);
  const data = response.data?.response;
  return {
    count:    data?.numFound || 0,
    page,
    next:     (data?.numFound || 0) > page * 20 ? page + 1 : null,
    previous: page > 1 ? page - 1 : null,
    results:  (data?.docs || []).map(formatIaDoc),
  };
}

// ─────────────────────────────────────────────────────────────────
// BROWSE BY SUBJECT
// ─────────────────────────────────────────────────────────────────
async function getBooksBySubject(subject, page = 1) {
  const iaQuery = `subject:(${subject}) AND mediatype:texts AND !access-restricted:true`;
  const url = buildIaUrl(iaQuery, FIELDS, page);
  const response = await http.get(url);
  const data = response.data?.response;
  return {
    count:   data?.numFound || 0,
    subject,
    results: (data?.docs || []).map(formatIaDoc),
  };
}

// ─────────────────────────────────────────────────────────────────
// SEARCH INDIAN COLLECTIONS
// ─────────────────────────────────────────────────────────────────
async function searchIndianBooks(query, page = 1) {
  const iaQuery = [
    `(${query})`,
    'mediatype:texts',
    '!access-restricted:true',
    '(collection:digitallibraryindia OR collection:booksbylanguage_hindi OR collection:opensource)',
  ].join(' AND ');
  const url = buildIaUrl(iaQuery, FIELDS, page);
  const response = await http.get(url);
  const data = response.data?.response;
  return {
    count:   data?.numFound || 0,
    page,
    results: (data?.docs || []).map(formatIaDoc),
  };
}

// ─────────────────────────────────────────────────────────────────
// GET BOOK BY ID — with retry on 503
// ─────────────────────────────────────────────────────────────────
async function getBookById(id) {
  const metaData = await fetchWithRetry(`${IA_BASE}/metadata/${id}`);
  const meta  = metaData?.metadata || {};
  const files = metaData?.files   || [];

  const { candidates, bestFormat } = buildCandidates(id, files);

  const formats = {};
  for (const c of candidates) {
    if (!formats[c.format]) formats[c.format] = c.url;
  }
  formats.page = `${IA_BASE}/details/${id}`;

  return {
    id,
    ia_id:           id,
    title:           normalizeField(meta.title)       || 'Unknown Title',
    authors:         parseCreators(meta.creator),
    description:     normalizeField(meta.description) || '',
    subjects:        parseArray(meta.subject).slice(0, 10),
    languages:       parseArray(meta.language),
    year:            meta.year || meta.date || null,
    publisher:       normalizeField(meta.publisher)   || null,
    cover_url:       `${IA_BASE}/services/img/${id}`,
    collection:      parseArray(meta.collection),
    formats,
    is_downloadable: candidates.length > 0,
    has_fulltext:    candidates.length > 0,
    preferred_format: bestFormat,
    source:          'internet_archive',
  };
}

// ─────────────────────────────────────────────────────────────────
// DOWNLOAD BOOK TEXT — tries all candidates with retries
// ─────────────────────────────────────────────────────────────────
async function downloadBookText(book) {
  const iaId = book.ia_id || book.id;
  if (!iaId) throw new Error(`No Internet Archive ID for "${book.title}"`);

  // Always re-fetch fresh file list
  const metaData = await fetchWithRetry(`${IA_BASE}/metadata/${iaId}`);
  const files    = metaData?.files || [];

  const { candidates } = buildCandidates(iaId, files);

  if (!candidates.length) {
    throw new Error(`No downloadable text/epub files found for "${book.title}" (${iaId})`);
  }

  // Try each candidate in priority order
  let lastError = null;
  for (const candidate of candidates) {
    try {
      console.log(`📥 Trying [${candidate.format}]: ${candidate.url}`);
      const content = await downloadWithRetry(candidate.url, candidate.format);
      console.log(`✅ Downloaded "${book.title}" successfully [${candidate.format}]`);
      return { content, format: candidate.format, url: candidate.url };
    } catch (err) {
      console.warn(`⚠️  Candidate failed (${err.message})`);
      lastError = err;
    }
  }

  throw new Error(`All download attempts failed for "${book.title}". Last error: ${lastError?.message}`);
}

// ─────────────────────────────────────────────────────────────────
// BUILD CANDIDATE LIST from IA file list
// Priority: epub > djvu.txt > plain .txt > pdf (last resort)
// ─────────────────────────────────────────────────────────────────
function buildCandidates(iaId, files) {
  const candidates = [];

  const epub = files.find(f => f.name?.endsWith('.epub'));
  const djvu = files.find(f => f.name?.endsWith('_djvu.txt'));
  const txts = files.filter(f =>
    f.name?.endsWith('.txt') &&
    !f.name.includes('meta') &&
    !f.name.includes('_djvu')
  );
  // Only use PDF if nothing else available — epub.js can't parse it
  // but we extract raw text from it via a different path
  const pdf = files.find(f =>
    f.name?.endsWith('.pdf') &&
    !f.name.includes('_thumb') &&
    !f.name.includes('_orig')
  );

  if (epub) candidates.push({ url: `${IA_BASE}/download/${iaId}/${epub.name}`, format: 'epub' });
  if (djvu) candidates.push({ url: `${IA_BASE}/download/${iaId}/${djvu.name}`, format: 'text' });
  for (const t of txts) candidates.push({ url: `${IA_BASE}/download/${iaId}/${t.name}`, format: 'text' });
  // Fallback: standard IA naming pattern
  candidates.push({ url: `${IA_BASE}/download/${iaId}/${iaId}_djvu.txt`, format: 'text' });
  if (pdf) candidates.push({ url: `${IA_BASE}/download/${iaId}/${pdf.name}`, format: 'pdf' });

  const bestFormat = candidates[0]?.format || null;
  return { candidates, bestFormat };
}

// ─────────────────────────────────────────────────────────────────
// FETCH WITH RETRY — for metadata calls (handles IA 503s)
// ─────────────────────────────────────────────────────────────────
async function fetchWithRetry(url, maxRetries = 4) {
  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      const res = await http.get(url);
      return res.data;
    } catch (err) {
      attempt++;
      const status = err.response?.status;
      if (status === 404 || status === 403) throw err;
      if (attempt < maxRetries) {
        const delay = attempt * 2000; // 2s, 4s, 6s
        console.warn(`  ↻ Metadata fetch attempt ${attempt}/${maxRetries} failed (${status || err.message}), retrying in ${delay/1000}s...`);
        await sleep(delay);
      } else throw err;
    }
  }
}

// ─────────────────────────────────────────────────────────────────
// DOWNLOAD WITH RETRY — for actual file downloads
// ─────────────────────────────────────────────────────────────────
async function downloadWithRetry(url, format, maxRetries = 3) {
  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      const response = await axios.get(url, {
        responseType: format === 'epub' ? 'arraybuffer' : 'text',
        timeout: 180000,
        headers: { 'User-Agent': 'AILibrary/1.0 (educational project)' },
      });
      return response.data;
    } catch (err) {
      attempt++;
      const status = err.response?.status;
      if (status === 404 || status === 403) throw err; // don't retry these
      if (attempt < maxRetries) {
        const delay = attempt * 3000; // 3s, 6s
        console.warn(`  ↻ Download attempt ${attempt}/${maxRetries} failed (${status || err.message}), retrying in ${delay/1000}s...`);
        await sleep(delay);
      } else throw err;
    }
  }
}

// ─────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────
function formatIaDoc(doc) {
  const id = doc.identifier;
  return {
    id,
    ia_id:           id,
    title:           normalizeField(doc.title) || 'Unknown Title',
    authors:         parseCreators(doc.creator),
    subjects:        parseArray(doc.subject).slice(0, 5),
    languages:       parseArray(doc.language),
    year:            doc.year || null,
    downloads:       doc.downloads || 0,
    collection:      parseArray(doc.collection),
    cover_url:       `${IA_BASE}/services/img/${id}`,
    is_downloadable: true,
    has_fulltext:    true,
    source:          'internet_archive',
    page_url:        `${IA_BASE}/details/${id}`,
  };
}

function normalizeField(val) {
  if (!val) return '';
  return Array.isArray(val) ? val[0] : String(val);
}

function parseArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(String);
  return String(val).split(';').map(s => s.trim()).filter(Boolean);
}

function parseCreators(creator) {
  return parseArray(creator).map(name => ({ name }));
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

module.exports = { searchBooks, getBookById, getBooksBySubject, searchIndianBooks, downloadBookText };