const mongoose = require("mongoose");

// Tracks a Stripe payment attempt for a booking
const paymentSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },

    // Stripe checkout session ID — used to match the webhook event
    stripeSessionId: { type: String, default: null },

    // Amount in INR that was charged (after discount)
    amount: { type: Number, required: true },

    // Mirrors Booking.paymentStatus — kept here for payment audit trail
    status: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },

    // Log of every Stripe webhook event received for this payment
    // Useful for debugging and compliance
    webhookEvents: [
      {
        type:       { type: String },   // e.g. "checkout.session.completed"
        receivedAt: { type: Date, default: Date.now },
        data:       { type: Object },   // raw event object for auditing
      },
    ],
  },
  { timestamps: true }
);

const Payment = mongoose.model("Payment", paymentSchema);
module.exports = Payment;
