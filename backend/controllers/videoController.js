const { extractYoutubeAudio, extractVideoAudio } = require('../services/audioExtractionService');
const path = require('path');

// Convert absolute file path to relative URL path for static serving
function toRelativeUrl(absolutePath) {
  const uploadsIdx = absolutePath.replace(/\\/g, '/').indexOf('uploads/');
  if (uploadsIdx !== -1) {
    return absolutePath.replace(/\\/g, '/').substring(uploadsIdx);
  }
  return absolutePath;
}

/**
 * POST /extract-youtube-audio
 * Extract audio from a YouTube URL and save to uploads/audio
 * Returns JSON with file path and details
 */
const extractYoutubeAudioController = async (req, res) => {
  try {
    const { youtubeUrl, videoTitle } = req.body;

    if (!youtubeUrl || typeof youtubeUrl !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'youtubeUrl is required and must be a string',
      });
    }

    console.log('=== extractYoutubeAudioController START ===');
    console.log('YouTube URL:', youtubeUrl);
    console.log('Video title:', videoTitle);

    const result = await extractYoutubeAudio(youtubeUrl, videoTitle || 'youtube_video');

    const relativeUrl = toRelativeUrl(result.filePath);
    console.log('Audio extracted successfully');
    console.log('Relative URL:', relativeUrl);

    res.json({
      success: true,
      message: 'Audio extracted from YouTube video',
      filePath: relativeUrl,
      absolutePath: result.filePath,
      fileName: result.fileName,
      fileSize: result.buffer.length,
    });
  } catch (error) {
    console.error('extractYoutubeAudioController error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

/**
 * POST /extract-video-audio
 * Extract audio from an uploaded video file and save to uploads/audio
 * Returns JSON with file path and details
 */
const extractVideoAudioController = async (req, res) => {
  try {
    if (!req.file && (!req.files || req.files.length === 0)) {
      return res.status(400).json({
        success: false,
        error: 'Video file is required',
      });
    }

    const videoFile = req.file || req.files[0];
    console.log('=== extractVideoAudioController START ===');
    console.log('Video file:', videoFile.path);

    const result = await extractVideoAudio(videoFile.path);

    console.log('Audio extracted successfully');
    console.log('File path:', result.filePath);
    console.log('File name:', result.fileName);

    const relativeUrl = toRelativeUrl(result.filePath);
    res.json({
      success: true,
      message: 'Audio extracted from video file',
      filePath: relativeUrl,
      absolutePath: result.filePath,
      fileName: result.fileName,
      fileSize: result.buffer.length,
    });
  } catch (error) {
    console.error('extractVideoAudioController error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

module.exports = {
  extractYoutubeAudioController,
  extractVideoAudioController,
};
