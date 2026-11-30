const mongoose = require("mongoose");

// Support Chat Message Model
// Represents 1 message inside a support ticket room
const messageSchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket",
      required: true,
    },

    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    senderRole: {
      type: String,
      enum: ["customer", "support", "admin", "ops"],
      required: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
    },

    seenAt: {
      type: Date,
      default: null, // set when the opposing party views/receives message
    },
  },
  { timestamps: true }
);

messageSchema.index({ ticketId: 1, createdAt: 1 });

const Message = mongoose.model("Message", messageSchema);
module.exports = Message;
