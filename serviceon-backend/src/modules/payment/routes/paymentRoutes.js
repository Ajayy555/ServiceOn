const express = require("express");
const { protect, requireRole } = require("../../../middleware/auth");
const {
  createCheckoutSession,
  getPaymentByBooking,
  getAllPaymentsAdmin,
} = require("../controllers/paymentController");

const router = express.Router();

// POST /payments/create-session — customer initiates Stripe checkout
router.post("/create-session", protect, createCheckoutSession);

// GET /payments/booking/:bookingId — check payment status
router.get("/booking/:bookingId", protect, getPaymentByBooking);

// GET /payments — Admin only: view all transactions
router.get("/", protect, requireRole("admin", "ops"), getAllPaymentsAdmin);

module.exports = router;
