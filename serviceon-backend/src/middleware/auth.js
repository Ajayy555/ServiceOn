const { verifyAccessToken } = require("../utils/token"); // ← shared utils

/**
 * protect — Reads accessToken cookie, verifies JWT, sets req.user.
 * Used as middleware before any protected route across ALL modules.
 */
const protect = (req, res, next) => {
  const token = req.cookies.accessToken;
  if (!token) {
    return res.status(401).json({ message: "Not authenticated. Please log in." });
  }
  try {
    const decoded = verifyAccessToken(token);
    req.user = { userId: decoded.userId, role: decoded.role };
    next();
  } catch (error) {
    const message =
      error.name === "TokenExpiredError"
        ? "Session expired. Please refresh your token."
        : "Invalid token. Please log in again.";
    return res.status(401).json({ message });
  }
};

/**
 * requireRole(...roles) — Role gate, must follow protect.
 * Usage: router.get('/admin', protect, requireRole('admin'), handler)
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required: ${roles.join(" or ")}. Your role: ${req.user.role}`,
      });
    }
    next();
  };
};

module.exports = { protect, requireRole };
