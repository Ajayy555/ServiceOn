const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const Payment = require("../models/Payment");
const Booking = require("../../booking/models/Booking");
const Service = require("../../booking/models/Service");

// ── POST /payments/create-session ─────────────────────────────────────────────
// Creates a Stripe Checkout session for online payment.
// The customer is redirected to Stripe's hosted payment page.
//
// 🆕 STRIPE CONCEPT:
//   Stripe Checkout = Stripe's hosted payment page (no card UI to build)
//   stripe.checkout.sessions.create() → returns a URL → redirect customer there
//   On success → Stripe calls our /webhook endpoint automatically
const createCheckoutSession = async (req, res) => {
  try {
    const { bookingId } = req.body;

    // Load booking + service for pricing
    const booking = await Booking.findById(bookingId).populate("serviceId");
    if (!booking) return res.status(404).json({ message: "Booking not found." });

    if (booking.paymentMode !== "online") {
      return res.status(400).json({ message: "This booking uses Cash on Delivery." });
    }

    if (booking.paymentStatus === "paid") {
      return res.status(400).json({ message: "Booking already paid." });
    }

    const service = booking.serviceId;

    // Stripe amounts are in the SMALLEST currency unit:
    // For INR → paise (100 paise = ₹1)
    // So ₹400 → 40000 paise
    const amountInPaise = Math.round(booking.customerPaidAmount * 100);

    // Create Stripe Checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",

      line_items: [
        {
          price_data: {
            currency: "inr",
            unit_amount: amountInPaise,
            product_data: {
              name: service.name,
              description: `ServiceON booking — ${booking.discountApplied}% online discount applied`,
            },
          },
          quantity: 1,
        },
      ],

      // metadata is passed back in the webhook — this is how we know
      // WHICH booking to update when Stripe confirms the payment
      metadata: {
        bookingId: bookingId.toString(),
        userId: req.user.userId.toString(),
      },

      success_url: process.env.STRIPE_SUCCESS_URL + `?bookingId=${bookingId}`,
      cancel_url: process.env.STRIPE_CANCEL_URL + `?bookingId=${bookingId}`,
    });

    // Save pending Payment record in our DB
    await Payment.create({
      bookingId,
      stripeSessionId: session.id,
      amount: booking.customerPaidAmount,
      status: "pending",
    });

    // Return session URL — frontend redirects customer to this
    res.status(200).json({
      message: "Checkout session created.",
      sessionUrl: session.url,
      sessionId: session.id,
    });
  } catch (error) {
    console.error("❌ Stripe Session Creation Error:", error);
    res.status(500).json({ message: "Stripe session creation failed.", error: error.message });
  }
};

// ── POST /payments/webhook ────────────────────────────────────────────────────
// Stripe calls this endpoint when a payment event happens.
// We verify the request is genuinely from Stripe (webhook signature check).
//
// 🆕 STRIPE WEBHOOK CONCEPT:
//   After payment, Stripe sends an HTTP POST to this URL.
//   Anyone could fake this request — so Stripe includes a signature header.
//   We verify it using our STRIPE_WEBHOOK_SECRET.
//   If signature doesn't match → reject (not from Stripe).
//
// ⚠️  This route needs raw body (Buffer), NOT parsed JSON.
//     That's why we set express.raw() in the route config below.
const stripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];

  let event;
  try {
    // stripe.webhooks.constructEvent verifies the signature
    // req.body must be the raw Buffer — NOT JSON.parse'd
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("❌ Webhook signature verification failed:", err.message);
    return res.status(400).json({ message: `Webhook error: ${err.message}` });
  }

  // Handle specific event types
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const { bookingId } = session.metadata;

    try {
      // Update Payment record
      await Payment.findOneAndUpdate(
        { stripeSessionId: session.id },
        {
          status: "paid",
          $push: {
            webhookEvents: {
              type: event.type,
              receivedAt: new Date(),
              data: session,
            },
          },
        }
      );

      // Update Booking payment status
      await Booking.findByIdAndUpdate(bookingId, {
        paymentStatus: "paid",
        paymentMode: "online",
      });

      console.log(`✅ Payment confirmed for booking: ${bookingId}`);
    } catch (err) {
      console.error("❌ Error updating records after payment:", err.message);
      // Still return 200 to Stripe — if we return error, Stripe retries the webhook
      // We'll handle data inconsistency separately
    }
  }

  if (event.type === "checkout.session.expired") {
    // Session expired (customer took too long on Stripe page)
    const session = event.data.object;
    await Payment.findOneAndUpdate(
      { stripeSessionId: session.id },
      { status: "failed", $push: { webhookEvents: { type: event.type, receivedAt: new Date() } } }
    );
    // Booking stays paymentStatus: "pending" — can retry
  }

  // IMPORTANT: Always return 200 quickly to Stripe
  // If we return 4xx/5xx, Stripe retries the webhook multiple times
  res.status(200).json({ received: true });
};

// GET /payments/booking/:bookingId — payment status for a booking
const getPaymentByBooking = async (req, res) => {
  try {
    const payment = await Payment.findOne({ bookingId: req.params.bookingId });
    if (!payment) return res.status(404).json({ message: "Payment record not found." });

    // Fallback: If DB shows pending but session is paid on Stripe, update local state
    if (payment.status === "pending" && payment.stripeSessionId) {
      try {
        const session = await stripe.checkout.sessions.retrieve(payment.stripeSessionId);
        if (session && session.payment_status === "paid") {
          payment.status = "paid";
          await payment.save();

          await Booking.findByIdAndUpdate(req.params.bookingId, {
            paymentStatus: "paid",
            paymentMode: "online",
          });
          console.log(`⚡ Payment & Booking status synced to paid via fallback API check for booking: ${req.params.bookingId}`);
        }
      } catch (stripeErr) {
        console.error("❌ Stripe API retrieve fallback check failed:", stripeErr.message);
      }
    }

    res.status(200).json({ payment });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /payments — Admin only fetch all transaction records
const getAllPaymentsAdmin = async (req, res) => {
  try {
    const payments = await Payment.find({})
      .populate({
        path: "bookingId",
        populate: [
          { path: "userId", select: "name email phone" },
          { path: "serviceId", select: "name category basePrice" }
        ]
      })
      .sort({ createdAt: -1 });
    res.status(200).json({ payments });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

module.exports = {
  createCheckoutSession,
  stripeWebhook,
  getPaymentByBooking,
  getAllPaymentsAdmin,
};
