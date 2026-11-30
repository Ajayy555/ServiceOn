const express = require("express");
const { verifyAccessToken } = require("../../../utils/token");
const { chatWithAI, voiceWithAI } = require("../controllers/aiController");

const router = express.Router();

/**
 * optionalAuth — Soft auth middleware.
 * If accessToken cookie exists + is valid → sets req.user (same as protect).
 * If no token or invalid → sets req.user = null and continues (no 401).
 * This allows the AI agent to work for both guests and logged-in users.
 */
const optionalAuth = (req, res, next) => {
  const token = req.cookies?.accessToken;
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const decoded = verifyAccessToken(token);
    req.user = { userId: decoded.userId, role: decoded.role };
  } catch {
    // Expired or invalid — treat as guest
    req.user = null;
  }
  next();
};

// POST /ai/chat — Works for guests (browse/ask) and logged-in users (book/status)
router.post("/ai/chat", optionalAuth, chatWithAI);

// POST /ai/voice — Raw audio: MediaRecorder → Deepgram → Groq → ElevenLabs
router.post(
  "/ai/voice",
  express.raw({ type: ["audio/webm", "audio/wav", "audio/mp3", "audio/ogg", "*/*"], limit: "10mb" }),
  optionalAuth,
  voiceWithAI
);

module.exports = router;
