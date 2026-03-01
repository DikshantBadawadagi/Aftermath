const AdmZip = require('adm-zip');
const { parseString } = require('xml2js');
const { convert } = require('html-to-text');
const { promisify } = require('util');

const parseXml = promisify(parseString);

const CHUNK_SIZE = 500;       // tokens approx (we use words as proxy)
const CHUNK_OVERLAP = 50;     // words overlap between chunks

/**
 * Main entry: parse book content into structured chapters + chunks
 * @param {Buffer|string} content - raw epub buffer or plain text string
 * @param {string} format - 'epub' or 'text'
 * @param {object} bookMeta - { id, title, authors }
 * @returns {Array} chunks array
 */
async function parseBookIntoChunks(content, format, bookMeta) {
  let chapters = [];

  if (format === 'epub') {
    chapters = await parseEpub(content);
  } else {
    chapters = parseTextBook(content);
  }

  console.log(`📖 Parsed ${chapters.length} chapters from "${bookMeta.title}"`);

  // Now chunk each chapter
  const allChunks = [];
  let globalChunkIndex = 0;

  for (let chapterIndex = 0; chapterIndex < chapters.length; chapterIndex++) {
    const chapter = chapters[chapterIndex];
    const chunks = chunkText(chapter.content, CHUNK_SIZE, CHUNK_OVERLAP);

    for (let i = 0; i < chunks.length; i++) {
      allChunks.push({
        id: `${bookMeta.id}_ch${chapterIndex}_chunk${i}`,
        book_id: String(bookMeta.id),
        book_title: bookMeta.title,
        book_authors: (bookMeta.authors || [])
          .map((author) => author?.name || String(author))
          .filter(Boolean)
          .join(', '),
        chapter_index: chapterIndex,
        chapter_title: chapter.title || `Chapter ${chapterIndex + 1}`,
        chunk_index: i,
        global_chunk_index: globalChunkIndex++,
        text: chunks[i],
        word_count: chunks[i].split(/\s+/).length,
      });
    }
  }

  console.log(`✂️  Created ${allChunks.length} chunks total`);
  return allChunks;
}

module.exports = { parseBookIntoChunks, parseEpub, parseTextBook };

/**
 * Parse EPUB buffer into chapters
 */
async function parseEpub(buffer) {
  const zip = new AdmZip(Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer));
  const entries = zip.getEntries();

  // Find container.xml to get OPF path
  const containerEntry = entries.find(
    (e) => e.entryName === 'META-INF/container.xml'
  );
  if (!containerEntry) throw new Error('Invalid epub: no container.xml');

  const containerXml = containerEntry.getData().toString('utf8');
  const container = await parseXml(containerXml);
  const opfPath =
    container.container.rootfiles[0].rootfile[0].$['full-path'];

  // Parse OPF to get spine order
  const opfEntry = entries.find((e) => e.entryName === opfPath);
  if (!opfEntry) throw new Error('Invalid epub: OPF not found');

  const opfXml = opfEntry.getData().toString('utf8');
  const opf = await parseXml(opfXml);

  const basePath = opfPath.includes('/') ? opfPath.split('/').slice(0, -1).join('/') + '/' : '';

  // Build manifest id -> href map
  const manifest = {};
  const manifestItems = opf.package.manifest[0].item || [];
  for (const item of manifestItems) {
    manifest[item.$.id] = {
      href: basePath + item.$.href,
      mediaType: item.$['media-type'],
    };
  }

  // Get spine order
  const spineItems = opf.package.spine[0].itemref || [];
  const chapters = [];

  for (let i = 0; i < spineItems.length; i++) {
    const idref = spineItems[i].$.idref;
    const manifestItem = manifest[idref];
    if (!manifestItem || !manifestItem.mediaType.includes('html')) continue;

    const htmlEntry = entries.find(
      (e) => e.entryName === manifestItem.href || e.entryName === manifestItem.href.replace(basePath, '')
    );
    if (!htmlEntry) continue;

    const htmlContent = htmlEntry.getData().toString('utf8');
    const text = htmlToCleanText(htmlContent);

    if (text.trim().length < 100) continue; // skip tiny chapters (TOC, cover etc)

    // Try to extract chapter title from h1/h2
    const titleMatch = htmlContent.match(/<h[12][^>]*>(.*?)<\/h[12]>/i);
    const title = titleMatch
      ? convert(titleMatch[1], { wordwrap: false })
      : `Chapter ${chapters.length + 1}`;

    chapters.push({ title: title.trim(), content: text.trim() });
  }

  return chapters;
}

/**
 * Parse plain text book (Gutenberg style) into chapters
 * Splits on "CHAPTER" headings or "*** " delimiters
 */
function parseTextBook(text) {
  // Remove Gutenberg header/footer boilerplate
  const startMarker = text.indexOf('*** START OF');
  const endMarker = text.indexOf('*** END OF');

  let cleanText = text;
  if (startMarker !== -1) {
    const afterStart = text.indexOf('\n', startMarker);
    cleanText = text.substring(afterStart);
  }
  if (endMarker !== -1) {
    cleanText = cleanText.substring(0, cleanText.indexOf('*** END OF'));
  }

  // Try splitting by chapter headings
  const chapterRegex = /\n\s*\n(CHAPTER\s+[IVXLCDM\d]+[^\n]*)\n/gi;
  const parts = cleanText.split(chapterRegex);

  if (parts.length > 3) {
    // We found chapters
    const chapters = [];
    // parts[0] is preface, then alternating: title, content
    if (parts[0].trim().length > 200) {
      chapters.push({ title: 'Introduction', content: parts[0].trim() });
    }
    for (let i = 1; i < parts.length; i += 2) {
      const title = parts[i]?.trim() || `Chapter ${chapters.length + 1}`;
      const content = parts[i + 1]?.trim() || '';
      if (content.length > 100) {
        chapters.push({ title, content });
      }
    }
    return chapters;
  }

  // Fallback: split into ~3000 word sections
  const words = cleanText.split(/\s+/);
  const sectionSize = 3000;
  const chapters = [];

  for (let i = 0; i < words.length; i += sectionSize) {
    const sectionWords = words.slice(i, i + sectionSize);
    chapters.push({
      title: `Section ${chapters.length + 1}`,
      content: sectionWords.join(' '),
    });
  }

  return chapters;
}

/**
 * Split text into overlapping chunks of ~chunkSize words
 */
function chunkText(text, chunkSize = 500, overlap = 50) {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];

  let start = 0;
  while (start < words.length) {
    const end = Math.min(start + chunkSize, words.length);
    const chunk = words.slice(start, end).join(' ');
    chunks.push(chunk);

    if (end === words.length) break;
    start += chunkSize - overlap; // move forward with overlap
  }

  return chunks;
}

/**
 * Convert HTML to clean plain text
 */
function htmlToCleanText(html) {
  return convert(html, {
    wordwrap: false,
    selectors: [
      { selector: 'a', options: { ignoreHref: true } },
      { selector: 'img', format: 'skip' },
    ],
  });
}