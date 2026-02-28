const puppeteer = require("puppeteer");
const fs = require("fs");
const fsPromises = require("fs").promises;
const path = require("path");
const axios = require("axios");
const Groq = require("groq-sdk");
require("dotenv").config();

const groqClient = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * Captures a screenshot from a YouTube video at a specific timestamp
 * and generates an AI-based explanation of the content.
 */
const captureYouTubeScreenshot = async (req, res) => {
  let browser;
  try {
    const { videoId, timestamp } = req.body;

    if (!videoId) {
      return res
        .status(400)
        .json({ success: false, error: "Video ID is required" });
    }

    console.log(
      `🎬 Processing Video ID: ${videoId} at Timestamp: ${timestamp}`
    );

    browser = await puppeteer.launch({
      headless: "new",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--autoplay-policy=no-user-gesture-required",
        "--disable-features=IsolateOrigins,site-per-process",
      ],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });

    // Use a realistic user agent to avoid YouTube blocking
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    );

    // Use the full watch URL — embed URLs trigger Error 153 for videos
    // that have third-party embedding disabled by the owner.
    // The watch page has no such restriction.
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(timestamp)}s`;
    console.log(`🔗 Navigating to: ${watchUrl}`);

    await page.goto(watchUrl, { waitUntil: "domcontentloaded", timeout: 30000 });

    // Dismiss cookie/consent banners if present
    try {
      await page.waitForSelector('button[aria-label*="Accept"], button[aria-label*="Agree"], form[action*="consent"] button', { timeout: 3000 });
      await page.click('button[aria-label*="Accept"], button[aria-label*="Agree"], form[action*="consent"] button');
      console.log("🍪 Dismissed consent banner");
    } catch (_) { /* no banner */ }

    console.log("⏳ Waiting for video element...");
    await page.waitForSelector("video", { timeout: 20000 });

    // Mute, seek to timestamp, and play
    await page.evaluate((ts) => {
      const video = document.querySelector("video");
      if (video) {
        video.muted = true;
        video.currentTime = ts;
        video.play().catch(() => {});
      }
    }, timestamp);

    console.log("🎥 Video loaded. Waiting for frame to render...");
    await new Promise((resolve) => setTimeout(resolve, 4000));

    // Check if video element is visible and has dimensions
    const videoInfo = await page.evaluate(() => {
      const video = document.querySelector("video");
      if (!video) return null;
      const rect = video.getBoundingClientRect();
      return {
        width: rect.width,
        height: rect.height,
        readyState: video.readyState,
        currentTime: video.currentTime,
      };
    });
    console.log("📐 Video info:", videoInfo);

    console.log("📸 Taking screenshot...");
    let screenshot;

    if (videoInfo && videoInfo.width > 0 && videoInfo.height > 0) {
      // Screenshot just the video element (no YouTube UI chrome)
      const videoElement = await page.$("video");
      screenshot = await videoElement.screenshot({ type: "png" });
      console.log("✅ Captured video element screenshot");
    } else {
      // Fallback: full page screenshot cropped to viewport
      console.log("⚠️ Video element not visible. Capturing full page...");
      screenshot = await page.screenshot({
        type: "png",
        clip: { x: 0, y: 0, width: 1280, height: 720 },
      });
      console.log("✅ Captured full page screenshot as fallback");
    }

    // Define save path
    const savePath = path.join(
      __dirname,
      "..",
      "..",
      "frontend",
      "temp"
    );

    if (!fs.existsSync(savePath)) {
      fs.mkdirSync(savePath, { recursive: true });
    }

    // Save screenshot
    const fileName = `screenshot_${videoId}_${Date.now()}.png`;
    const filePath = path.join(savePath, fileName);
    await fsPromises.writeFile(filePath, screenshot);
    console.log(`✅ Screenshot saved at: ${filePath}`);

    await browser.close();
    browser = null;

    // 🔥 Call Gemini API to describe the image
    const description = await getGeminiDescription(filePath);

    res.json({
      success: true,
      message: "Screenshot saved successfully",
      filePath,
      description,
    });
  } catch (error) {
    console.error("❌ Screenshot error:", error);
    if (browser) await browser.close();
    res.status(500).json({
      success: false,
      error: "Failed to capture screenshot",
      details: error.message,
    });
  }
};

// 🎯 Function to Get Image Description using Groq vision (llama-3.2-11b-vision-preview)
// Free tier: 7000 requests/day — much higher than Gemini's free quota
const getGeminiDescription = async (imagePath) => {
  try {
    const imageBuffer = await fsPromises.readFile(imagePath);
    const base64Image = imageBuffer.toString("base64");
    console.log("🖼️ Sending image to Groq vision...");

    const response = await groqClient.chat.completions.create({
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: `data:image/png;base64,${base64Image}` },
            },
            {
              type: "text",
              text: "Describe what is shown in this screenshot from a YouTube video. Focus on any educational content, diagrams, text, or key visuals. Be concise (2-3 sentences).",
            },
          ],
        },
      ],
      max_tokens: 300,
    });

    const description = response.choices[0]?.message?.content || "No description generated.";
    console.log("📡 Groq Vision Description:", description.substring(0, 200) + "...");
    return description;
  } catch (error) {
    const msg = error?.message || '';
    if (msg.includes('429') || msg.includes('quota') || msg.includes('Too Many Requests')) {
      console.warn('⚠️ Groq quota exceeded — skipping description.');
      return 'AI description unavailable (quota exceeded). Screenshot captured successfully.';
    }
    console.error('🔥 Groq Vision Error:', msg);
    return 'AI description unavailable.';
  }
};

module.exports = { captureYouTubeScreenshot };
