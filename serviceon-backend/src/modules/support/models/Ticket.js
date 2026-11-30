const mongoose = require("mongoose");

// Support Ticket Model
// Allows customers to raise post-booking or general support inquiries
const ticketSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null, // optional, ticket can be general or booking-specific
    },

    subject: {
      type: String,
      required: true,
      trim: true,
    },

    // Category auto-assigned by AI pre-triage (Phase 8) or manually selected
    category: {
      type: String,
      enum: ["booking_issue", "payment_issue", "service_quality", "general"],
      default: "general",
    },

    status: {
      type: String,
      enum: ["open", "in_progress", "resolved", "closed"],
      default: "open",
    },

    assignedAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

ticketSchema.index({ status: 1, userId: 1 });

const Ticket = mongoose.model("Ticket", ticketSchema);
module.exports = Ticket;
