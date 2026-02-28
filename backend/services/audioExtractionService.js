const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

// yt-dlp executable path - use venv path since it's not on system PATH
const YT_DLP = process.env.YT_DLP_PATH || path.join(__dirname, '../../.venv/Scripts/yt-dlp.exe');
// ffmpeg executable path - not on system PATH, so specify explicitly
const FFMPEG = process.env.FFMPEG_PATH || 'C:\\ffmpeg\\ffmpeg-2025-12-18-git-78c75d546a-full_build\\bin\\ffmpeg.exe';

/**
 * Extract audio from YouTube URL
 * Requires yt-dlp to be installed on the system
 * @param {string} youtubeUrl - YouTube URL
 * @param {string} videoTitle - Video title for filename
 * @returns {Promise<Buffer>} Audio file buffer
 */
async function extractYoutubeAudio(youtubeUrl, videoTitle) {
  try {
    console.log('Extracting audio from YouTube URL:', youtubeUrl);

    const audioDir = path.join(__dirname, '../../uploads/audio');
    if (!fs.existsSync(audioDir)) {
      fs.mkdirSync(audioDir, { recursive: true });
    }

    const sanitizedTitle = videoTitle
      .replace(/[\r\n]+/g, ' ')          // remove newlines
      .replace(/[<>:"/\\|?*#=\[\]{}()!@$%^&~`]+/g, '') // remove special chars
      .replace(/\s+/g, '_')              // spaces to underscores
      .replace(/_+/g, '_')               // collapse multiple underscores
      .replace(/^_|_$/g, '')             // trim leading/trailing underscores
      .substring(0, 80);                 // limit length
    const outputName = `${sanitizedTitle || 'audio'}_${Date.now()}`;
    const audioPath = path.join(audioDir, `${outputName}.mp3`);

    // Use yt-dlp to extract first 60s of audio as MP3 (enough for voice cloning)
    // --download-sections limits the download range, keeping it fast and small
    // --js-runtimes node uses the installed Node.js runtime
    // --remote-components ejs:github downloads the EJS challenge solver (fixes format availability)
    // --ffmpeg-location points to ffmpeg since it's not on system PATH
    const command = `"${YT_DLP}" -f bestaudio --js-runtimes node --remote-components ejs:github --ffmpeg-location "${FFMPEG}" --download-sections "*0:00-1:00" --extract-audio --audio-format mp3 --audio-quality 192K -o "${audioPath.replace(/\.mp3$/, '')}.%(ext)s" "${youtubeUrl}"`;

    console.log('Running extraction command:', command);

    // yt-dlp may exit with non-zero code due to warnings even when download succeeds.
    // So we capture stdout/stderr from the error object and check file existence ourselves.
    let stdout = '', stderr = '';
    try {
      const result = await execAsync(command, { timeout: 180000 });
      stdout = result.stdout;
      stderr = result.stderr;
    } catch (execError) {
      stdout = execError.stdout || '';
      stderr = execError.stderr || '';
      console.log('yt-dlp exited with non-zero code (may still have succeeded). Checking for output file...');
    }
    console.log('yt-dlp stdout:', stdout);
    if (stderr) console.log('yt-dlp stderr (truncated):', stderr.slice(0, 500));

    // yt-dlp may output with slightly different name, try to find the file
    let finalAudioPath = audioPath;
    if (!fs.existsSync(finalAudioPath)) {
      // Try any mp3 file with our outputName prefix
      const files = fs.readdirSync(audioDir).filter(f => f.startsWith(outputName) && f.endsWith('.mp3'));
      if (files.length > 0) {
        finalAudioPath = path.join(audioDir, files[0]);
      } else {
        throw new Error(`Audio file was not created. yt-dlp output: ${stdout}\n${stderr.slice(0, 300)}`);
      }
    }

    console.log('Audio extracted and saved to:', finalAudioPath);

    return {
      buffer: fs.readFileSync(finalAudioPath),
      filePath: finalAudioPath,
      fileName: path.basename(finalAudioPath),
    };
  } catch (error) {
    console.error('YouTube audio extraction error:', error.message);
    throw new Error(`Failed to extract YouTube audio: ${error.message}`);
  }
}

/**
 * Extract audio from uploaded video file using FFmpeg
 * @param {string} videoFilePath - Path to video file
 * @returns {Promise<Buffer>} Audio file buffer
 */
async function extractVideoAudio(videoFilePath) {
  try {
    console.log('Extracting audio from video file:', videoFilePath);

    if (!fs.existsSync(videoFilePath)) {
      throw new Error('Video file not found');
    }

    const audioDir = path.join(__dirname, '../../uploads/audio');
    if (!fs.existsSync(audioDir)) {
      fs.mkdirSync(audioDir, { recursive: true });
    }

    const audioFileName = `extracted_${Date.now()}.mp3`;
    const audioPath = path.join(audioDir, audioFileName);

    // Use FFmpeg to extract first 60s of audio (enough for voice cloning)
    const command = `"${FFMPEG}" -i "${videoFilePath}" -t 60 -q:a 9 -map a "${audioPath}" -y`;

    console.log('Running FFmpeg extraction...');
    const { stdout, stderr } = await execAsync(command, { timeout: 120000 });
    console.log('FFmpeg stdout:', stdout);
    if (stderr) console.log('FFmpeg stderr:', stderr);

    if (!fs.existsSync(audioPath)) {
      throw new Error('Audio extraction failed');
    }

    console.log('Audio extracted and saved to:', audioPath);

    return {
      buffer: fs.readFileSync(audioPath),
      filePath: audioPath,
      fileName: audioFileName,
    };
  } catch (error) {
    console.error('Video audio extraction error:', error.message);
    throw new Error(`Failed to extract audio from video: ${error.message}`);
  }
}

module.exports = {
  extractYoutubeAudio,
  extractVideoAudio,
};
