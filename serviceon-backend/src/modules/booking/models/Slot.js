const mongoose = require("mongoose");

// A Slot is a specific time window on a specific date for a service.
// Status has TWO layers:
//   MongoDB level → "available" or "booked" (permanent)
//   Redis level   → "locked" for ~5 min while a customer is in checkout
//                   (temporary, auto-expires, not stored in MongoDB)
const slotSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },

    // The calendar date for this slot (e.g. 2026-08-01)
    date: { type: Date, required: true },

    // Human-readable time string (e.g. "10:00 AM", "02:30 PM")
    time: { type: String, required: true },

    // Permanent MongoDB status — "locked" is handled in Redis, not here
    status: {
      type: String,
      enum: ["available", "booked"],
      default: "available",
    },
  },
  { timestamps: true }
);

// Compound index: fast lookups for "all available slots for service X on date Y"
slotSchema.index({ serviceId: 1, date: 1, status: 1 });

const Slot = mongoose.model("Slot", slotSchema);
module.exports = Slot;
