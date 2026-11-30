const mongoose = require("mongoose");

// SlotConfig — Defines the weekly recurring time slots for a service.
// Admin configures: "For service X, every Monday offer slots at 09:00 AM, 11:00 AM, 01:00 PM"
// The "Generate Slots" action reads these configs and creates Slot documents in bulk.
const slotConfigSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },

    // 0 = Sunday, 1 = Monday, ..., 6 = Saturday (standard JS Date.getDay() format)
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },

    // Array of time strings, e.g. ["09:00 AM", "11:00 AM", "01:00 PM"]
    timeSlots: {
      type: [String],
      default: ["09:00 AM", "11:00 AM", "01:00 PM", "03:00 PM", "05:00 PM"],
    },

    // Capacity per slot window
    slotCapacity: {
      type: Number,
      default: 5,
    },

    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// One config entry per service+day combination
slotConfigSchema.index({ serviceId: 1, dayOfWeek: 1 }, { unique: true });

const SlotConfig = mongoose.model("SlotConfig", slotConfigSchema);
module.exports = SlotConfig;
