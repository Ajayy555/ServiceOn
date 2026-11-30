const mongoose = require("mongoose");

const assignmentAttemptSchema = new mongoose.Schema({
  staffId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  attemptedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ["notified", "accepted", "rejected", "timed_out"], default: "notified" },
  distanceKm: { type: Number },
});

const bookingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    slotId: { type: mongoose.Schema.Types.ObjectId, ref: "Slot", required: true },
    address: {
      text: { type: String, required: true },
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    paymentMode: { type: String, enum: ["online", "cod"], required: true },
    discountApplied: { type: Number, default: 0 },
    customerPaidAmount: { type: Number, required: true },
    staffPayoutAmount: { type: Number, required: true },
    paymentStatus: { type: String, enum: ["pending", "paid", "refunded"], default: "pending" },
    jobStatus: {
      type: String,
      enum: ["unassigned", "assigned", "accepted", "on-the-way", "in-progress", "completed", "cancelled", "rejected"],
      default: "unassigned",
    },
    assignedStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    assignmentAttempts: [assignmentAttemptSchema],
    // 4-Hour SLA Monitor Tracking Flags
    slaExpired: { type: Boolean, default: false },
    slaExpiredAt: { type: Date },
    lastAssignedStaffName: { type: String, default: "" },
  },
  { timestamps: true }
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ assignedStaffId: 1, jobStatus: 1 });

const Booking = mongoose.model("Booking", bookingSchema);
module.exports = Booking;
