/**
 * Audio extraction utility for videos
 * Uses FFmpeg to extract audio from video files
 * Stores audio in IndexedDB (browser storage)
 */

let FFmpeg = null;
let ffmpeg = null;

// Dynamically load FFmpeg
async function loadFFmpeg() {
  if (ffmpeg) return ffmpeg;

  try {
    const FFmpegModule = await import('@ffmpeg/ffmpeg');
    const { FFmpeg: FFmpegClass } = FFmpegModule;
    const { toBlobURL } = FFmpegModule;

    FFmpeg = FFmpegClass;
    ffmpeg = new FFmpegClass();

    const coreURL = await toBlobURL(
      'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/ffmpeg-core.js',
      'text/javascript'
    );
    const wasmURL = await toBlobURL(
      'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/ffmpeg-core.wasm',
      'application/wasm'
    );

    ffmpeg.load({ coreURL, wasmURL });
    return ffmpeg;
  } catch (error) {
    console.error('Failed to load FFmpeg:', error);
    return null;
  }
}

/**
 * Extract audio from a video file/blob
 * @param {File | Blob} videoFile - The video file
 * @param {string} fileName - Output audio filename
 * @returns {Promise<Blob>} Audio blob
 */
export async function extractAudioFromVideo(videoFile, fileName = 'extracted_audio') {
  try {
    const ff = await loadFFmpeg();
    if (!ff) throw new Error('FFmpeg not available');

    // Read video file
    const videoData = await videoFile.arrayBuffer();
    const videoFileName = videoFile.name || 'video.mp4';
    const audioFileName = `${fileName}.mp3`;

    // Write video to FFmpeg filesystem
    ff.writeFile(videoFileName, new Uint8Array(videoData));

    // Extract audio to MP3
    await ff.exec(['-i', videoFileName, '-q:a', '9', '-map', 'a', audioFileName]);

    // Read the extracted audio
    const audioData = ff.readFile(audioFileName);
    const audioBlob = new Blob([audioData.buffer], { type: 'audio/mpeg' });

    // Clean up
    ff.deleteFile(videoFileName);
    ff.deleteFile(audioFileName);

    return audioBlob;
  } catch (error) {
    console.error('Audio extraction error:', error);
    throw error;
  }
}

/**
 * Extract audio from YouTube video URL
 * Requires backend support (yt-dlp or similar)
 * @param {string} youtubeUrl - YouTube URL
 * @param {string} videoTitle - Video title for filename
 * @returns {Promise<Blob>} Audio blob
 */
export async function extractAudioFromYoutube(youtubeUrl, videoTitle = 'youtube_audio') {
  try {
    const response = await fetch('/api/video/extract-youtube-audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ youtubeUrl, videoTitle }),
    });

    if (!response.ok) throw new Error('Failed to extract YouTube audio');

    return await response.blob();
  } catch (error) {
    console.error('YouTube audio extraction error:', error);
    throw error;
  }
}

/**
 * Save audio to IndexedDB (browser local storage)
 * @param {string} dbName - Database name
 * @param {string} storeName - Object store name
 * @param {Blob} audioBlob - Audio blob to store
 * @param {string} key - Key to store audio under
 * @returns {Promise<void>}
 */
export async function saveAudioToIndexedDB(dbName, storeName, audioBlob, key) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = (event) => {
      const db = event.target.result;

      // Create object store if needed
      if (!db.objectStoreNames.contains(storeName)) {
        db.onupgradeneeded = (e) => {
          e.target.result.createObjectStore(storeName);
        };
      }

      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const putRequest = store.put(audioBlob, key);

      putRequest.onerror = () => reject(putRequest.error);
      putRequest.onsuccess = () => {
        console.log(`Audio saved to IndexedDB: ${key}`);
        resolve();
      };
    };
  });
}

/**
 * Get audio from IndexedDB
 * @param {string} dbName - Database name
 * @param {string} storeName - Object store name
 * @param {string} key - Key to retrieve
 * @returns {Promise<Blob>} Audio blob
 */
export async function getAudioFromIndexedDB(dbName, storeName, key) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = (event) => {
      const db = event.target.result;
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const getRequest = store.get(key);

      getRequest.onerror = () => reject(getRequest.error);
      getRequest.onsuccess = () => resolve(getRequest.result);
    };
  });
}

/**
 * Save audio blob as a downloadable file or FormData
 * @param {Blob} audioBlob - Audio blob
 * @param {string} fileName - Filename for download
 * @returns {File} File object for upload
 */
export function blobToFile(audioBlob, fileName = 'extracted_audio.mp3') {
  return new File([audioBlob], fileName, { type: 'audio/mpeg' });
}

/**
 * List all saved audio files from IndexedDB
 * @param {string} dbName - Database name
 * @param {string} storeName - Object store name
 * @returns {Promise<Array>} Array of keys
 */
export async function listAudioFiles(dbName, storeName) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = (event) => {
      const db = event.target.result;
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const keysRequest = store.getAllKeys();

      keysRequest.onerror = () => reject(keysRequest.error);
      keysRequest.onsuccess = () => resolve(keysRequest.result);
    };
  });
}

/**
 * Delete audio from IndexedDB
 * @param {string} dbName - Database name
 * @param {string} storeName - Object store name
 * @param {string} key - Key to delete
 * @returns {Promise<void>}
 */
export async function deleteAudioFromIndexedDB(dbName, storeName, key) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = (event) => {
      const db = event.target.result;
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const deleteRequest = store.delete(key);

      deleteRequest.onerror = () => reject(deleteRequest.error);
      deleteRequest.onsuccess = () => {
        console.log(`Audio deleted from IndexedDB: ${key}`);
        resolve();
      };
    };
  });
}
