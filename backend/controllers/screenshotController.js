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
    const { videoId, timestamp, currentTopic, notes } = req.body;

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
        "--disable-dev-shm-usage",
        "--autoplay-policy=no-user-gesture-required",
        "--disable-features=IsolateOrigins,site-per-process",
        // Force software rendering so video frames are visible in headless mode
        "--use-gl=swiftshader",
        "--enable-unsafe-swiftshader",
        "--ignore-gpu-blocklist",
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

    // Click the page once to satisfy autoplay gesture requirement
    await page.mouse.click(640, 360);
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Mute, seek to timestamp, pause at exact frame
    await page.evaluate((ts) => {
      const video = document.querySelector("video");
      if (video) {
        video.muted = true;
        video.currentTime = ts;
        video.pause();
      }
    }, timestamp);

    console.log("🎥 Waiting for video frame to render at timestamp...");

    // Wait until video is seeked to the requested frame (readyState >= 3 = HAVE_FUTURE_DATA)
    await page.evaluate((ts) => {
      return new Promise((resolve) => {
        const video = document.querySelector("video");
        if (!video) { resolve(); return; }
        // Already at the right time and has data
        if (video.readyState >= 3 && Math.abs(video.currentTime - ts) < 2) {
          resolve();
          return;
        }
        const onSeeked = () => {
          video.removeEventListener("seeked", onSeeked);
          resolve();
        };
        video.addEventListener("seeked", onSeeked);
        // Fallback: resolve after 5s regardless
        setTimeout(resolve, 5000);
      });
    }, timestamp);

    // Extra paint time so the decoded frame is composited
    await new Promise((resolve) => setTimeout(resolve, 1500));

    console.log("📸 Taking screenshot...");
    let screenshot;

    // Try #movie_player container first (YouTube's rendered player div — captures actual frame)
    const playerEl = await page.$("#movie_player");
    if (playerEl) {
      screenshot = await playerEl.screenshot({ type: "png" });
      console.log("✅ Captured #movie_player screenshot");
    } else {
      // Fallback: check video element dimensions
      const videoInfo = await page.evaluate(() => {
        const video = document.querySelector("video");
        if (!video) return null;
        const rect = video.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
      console.log("📐 Video info:", videoInfo);

      if (videoInfo && videoInfo.width > 0 && videoInfo.height > 0) {
        const videoElement = await page.$("video");
        screenshot = await videoElement.screenshot({ type: "png" });
        console.log("✅ Captured video element screenshot");
      } else {
        console.log("⚠️ Falling back to viewport screenshot...");
        screenshot = await page.screenshot({
          type: "png",
          clip: { x: 0, y: 0, width: 1280, height: 720 },
        });
        console.log("✅ Captured viewport screenshot as fallback");
      }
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

    // 🔥 Describe the screenshot using Groq Vision with video context
    const description = await getGeminiDescription(filePath, currentTopic, notes);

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

// 🎯 Function to Get Image Description using Groq vision with video-specific context
const getGeminiDescription = async (imagePath, currentTopic = "", notes = "") => {
  try {
    const imageBuffer = await fsPromises.readFile(imagePath);
    const base64Image = imageBuffer.toString("base64");
    console.log("🖼️ Sending image to Groq vision...");

    // Build a context-aware prompt so the description is relevant to the actual video
    let promptText = "You are analyzing a screenshot from an educational video.";
    if (currentTopic) {
      promptText += ` The video is currently teaching the topic: "${currentTopic}".`;
    }
    if (notes && notes.trim()) {
      promptText += ` Here is a summary of what the video covers:\n${notes.trim().slice(0, 800)}`;
    }
    promptText += `\n\nLooking at this screenshot, describe specifically what concept, diagram, formula, code, or visual is being shown and how it relates to "${currentTopic || 'the lesson'}". Be concise and educational (2-3 sentences).`;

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
              text: promptText,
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
