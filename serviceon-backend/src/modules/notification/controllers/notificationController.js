const Notification = require("../models/Notification");
const User = require("../../auth/models/User");
const { getIO } = require("../../../config/socket");

// Helper to create and emit notification
const createNotification = async ({ userId, title, message, type, data }) => {
  try {
    const notification = await Notification.create({
      userId,
      title,
      message,
      type,
      data,
    });

    const io = getIO();
    // Emit to specific user room (e.g. staff, customer, or individual admin)
    io.to(`user:${userId}`).emit("notification:new", notification);

    // If recipient is admin/ops/support, also emit to their respective rooms
    const recipient = await User.findById(userId);
    if (recipient && ["admin", "ops", "support"].includes(recipient.role)) {
      io.to(recipient.role).emit("notification:new", notification);
      io.to("admin").emit("notification:new", notification); // fallback general admin group
    }

    return notification;
  } catch (error) {
    console.error("Error creating notification:", error.message);
  }
};

// GET /notifications — fetch notifications for logged in user
const getUserNotifications = async (req, res) => {
  try {
    const userId = req.user.userId;
    const notifications = await Notification.find({ userId })
      .sort({ createdAt: -1 })
      .limit(50);
    res.status(200).json({ notifications });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// PATCH /notifications/mark-read — mark all notifications as read for logged in user
const markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.userId;
    await Notification.updateMany({ userId, isRead: false }, { isRead: true });
    res.status(200).json({ message: "All notifications marked as read." });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// PATCH /notifications/:id/read — mark a single notification as read
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      { isRead: true },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ message: "Notification not found." });
    }
    res.status(200).json({ notification });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

module.exports = {
  createNotification,
  getUserNotifications,
  markAllAsRead,
  markAsRead,
};
