import { useState, useCallback } from 'react';
import { extractAudioFromVideo, saveAudioToIndexedDB, blobToFile } from './audioExtraction';

/**
 * Custom hook for extracting and managing audio from videos
 * Handles extraction, storage in IndexedDB, and retrieval
 */
export function useAudioExtraction() {
  const [extractedAudio, setExtractedAudio] = useState(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedFileName, setExtractedFileName] = useState(null);
  const [error, setError] = useState(null);
  const [savedAudios, setSavedAudios] = useState([]);

  const DB_NAME = 'VideoStore';
  const STORE_NAME = 'audios';

  /**
   * Extract audio from a video file
   * @param {File} videoFile - The video file to extract from
   * @param {string} customFileName - Optional custom name for the audio
   */
  const extractAudio = useCallback(async (videoFile, customFileName = null) => {
    try {
      setIsExtracting(true);
      setError(null);

      const fileName = customFileName || videoFile.name.split('.')[0];
      console.log(`Extracting audio from ${videoFile.name}...`);

      // Extract audio using FFmpeg
      const audioBlob = await extractAudioFromVideo(videoFile, fileName);
      console.log('Audio extracted successfully');

      // Save to IndexedDB
      await saveAudioToIndexedDB(DB_NAME, STORE_NAME, audioBlob, fileName);
      console.log(`Audio saved to IndexedDB as: ${fileName}`);

      // Store in component state
      setExtractedAudio(audioBlob);
      setExtractedFileName(fileName);

      // Refresh the list of saved audios
      await refreshSavedAudios();

      return { success: true, audioBlob, fileName };
    } catch (err) {
      const errorMsg = err.message || 'Failed to extract audio';
      setError(errorMsg);
      console.error('Audio extraction error:', errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setIsExtracting(false);
    }
  }, []);

  /**
   * Get the current extracted audio as a File object
   * Useful for uploading to voice cloning API
   */
  const getAudioAsFile = useCallback(() => {
    if (!extractedAudio || !extractedFileName) return null;
    return blobToFile(extractedAudio, `${extractedFileName}.mp3`);
  }, [extractedAudio, extractedFileName]);

  /**
   * Refresh list of saved audios from IndexedDB
   */
  const refreshSavedAudios = useCallback(async () => {
    try {
      const request = indexedDB.open(DB_NAME, 1);

      return new Promise((resolve) => {
        request.onsuccess = (event) => {
          const db = event.target.result;
          const transaction = db.transaction(STORE_NAME, 'readonly');
          const store = transaction.objectStore(STORE_NAME);
          const keysRequest = store.getAllKeys();

          keysRequest.onsuccess = () => {
            setSavedAudios(keysRequest.result || []);
            resolve(keysRequest.result);
          };

          keysRequest.onerror = () => {
            setSavedAudios([]);
            resolve([]);
          };
        };

        request.onerror = () => {
          setSavedAudios([]);
          resolve([]);
        };
      });
    } catch (err) {
      console.error('Failed to list audios:', err);
      return [];
    }
  }, []);

  /**
   * Clear all saved audios from IndexedDB
   */
  const clearAllAudios = useCallback(async () => {
    try {
      const request = indexedDB.open(DB_NAME, 1);

      return new Promise((resolve) => {
        request.onsuccess = (event) => {
          const db = event.target.result;
          const transaction = db.transaction(STORE_NAME, 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          const clearRequest = store.clear();

          clearRequest.onsuccess = () => {
            setSavedAudios([]);
            resolve(true);
          };

          clearRequest.onerror = () => resolve(false);
        };

        request.onerror = () => resolve(false);
      });
    } catch (err) {
      console.error('Failed to clear audios:', err);
      return false;
    }
  }, []);

  // Initialize on mount
  React.useEffect(() => {
    refreshSavedAudios();
  }, [refreshSavedAudios]);

  return {
    extractAudio,
    getAudioAsFile,
    extractedAudio,
    extractedFileName,
    isExtracting,
    error,
    savedAudios,
    refreshSavedAudios,
    clearAllAudios,
  };
}

export default useAudioExtraction;
