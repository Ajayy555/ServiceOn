const express = require("express");
const { protect } = require("../../../middleware/auth");
const {
  getUserNotifications,
  markAllAsRead,
  markAsRead,
} = require("../controllers/notificationController");

const router = express.Router();

router.get("/", protect, getUserNotifications);
router.patch("/mark-read", protect, markAllAsRead);
router.patch("/:id/read", protect, markAsRead);

module.exports = router;
