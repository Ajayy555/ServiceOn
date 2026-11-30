const express = require("express");
const rateLimit = require("express-rate-limit");
const { register, login, refresh, logout, getMe } = require("../controllers/authController");
const { getTeamMembers, createTeamMember, updateTeamMember, deleteTeamMember, resetTeamMemberPassword } = require("../controllers/teamController");
const { protect, requireRole } = require("../../../middleware/auth"); // ← shared middleware

const router = express.Router();

// Rate limiter: 10 requests per IP per 15 min on auth endpoints (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 10,
  message: { message: "Too many attempts. Try again in 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Public
router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/refresh", refresh);
router.post("/logout", logout);

// Protected (needs valid access token cookie)
router.get("/me", protect, getMe);

// ── Team & Staff CRUD routes (Admin / Ops) ───────────────────────────────────
router.get("/team", protect, requireRole("admin", "ops"), getTeamMembers);
router.post("/team", protect, requireRole("admin"), createTeamMember);
router.patch("/team/:id", protect, requireRole("admin", "ops"), updateTeamMember);
router.patch("/team/:id/reset-password", protect, requireRole("admin"), resetTeamMemberPassword);
router.delete("/team/:id", protect, requireRole("admin"), deleteTeamMember);

module.exports = router;
