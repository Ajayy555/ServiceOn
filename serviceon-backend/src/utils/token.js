const jwt = require("jsonwebtoken");
const redisClient = require("../config/redis"); // ← shared config

const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 604800 seconds

// ── Generate tokens ───────────────────────────────────────────────────────────

const generateAccessToken = (user) => {
  return jwt.sign(
    { userId: user._id, role: user.role },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRY }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { userId: user._id, role: user.role },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
  );
};

// ── Redis operations (graceful degradation when Redis is down) ────────────────
// Key pattern: "refresh:<userId>" — namespaced to avoid collisions with
// other Redis keys (e.g. "slot-lock:<slotId>", "rate:<ip>")
//
// ⚠️  All Redis ops wrapped in try-catch: if Redis is unavailable, auth
//     still works via HTTP-only cookie tokens. Only revocation is affected.

const storeRefreshToken = async (userId, token) => {
  try {
    await redisClient.set(`refresh:${userId}`, token, "EX", REFRESH_TOKEN_TTL_SECONDS);
  } catch (err) {
    console.warn("⚠️  Redis unavailable — refresh token not stored in cache (login still succeeds):", err.message);
  }
};

const getStoredRefreshToken = async (userId) => {
  try {
    return await redisClient.get(`refresh:${userId}`);
  } catch (err) {
    console.warn("⚠️  Redis unavailable — refresh token lookup skipped:", err.message);
    return null; // caller will treat null as "not found" — force re-login if needed
  }
};

const deleteRefreshToken = async (userId) => {
  try {
    await redisClient.del(`refresh:${userId}`);
  } catch (err) {
    console.warn("⚠️  Redis unavailable — refresh token not deleted from cache:", err.message);
  }
};

// ── Verify tokens ─────────────────────────────────────────────────────────────

const verifyAccessToken = (token) => {
  // Throws TokenExpiredError or JsonWebTokenError if invalid
  return jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
};

const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
};

// ── Cookie helpers ────────────────────────────────────────────────────────────
// Centralised so every route uses identical cookie settings

const setCookies = (res, accessToken, refreshToken) => {
  const isProduction = process.env.NODE_ENV === "production";
  res.cookie("accessToken", accessToken, {
    httpOnly: true,               // JS cannot read — XSS protection
    secure: isProduction,         // HTTPS only in prod
    sameSite: "strict",           // no cross-site sending — CSRF protection
    maxAge: 15 * 60 * 1000,      // 15 minutes in ms
  });
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  });
};

const clearCookies = (res) => {
  res.clearCookie("accessToken");
  res.clearCookie("refreshToken");
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  storeRefreshToken,
  getStoredRefreshToken,
  deleteRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  setCookies,
  clearCookies,
};
