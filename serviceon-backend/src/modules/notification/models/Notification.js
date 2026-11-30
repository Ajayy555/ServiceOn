const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true, // recipient of the notification (can be admin, ops, staff, or customer)
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ["job_assigned", "job_declined", "sla_expired", "ticket_created", "ticket_message", "general"],
      default: "general",
    },
    data: {
      type: mongoose.Schema.Types.Mixed, // e.g. bookingId, ticketId, etc.
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const Notification = mongoose.model("Notification", notificationSchema);
module.exports = Notification;
