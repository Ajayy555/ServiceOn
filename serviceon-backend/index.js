require("dotenv").config(); // MUST be first — loads .env before anything reads process.env

const http = require("http");
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const connectDB = require("./src/config/db");
const { initSocket } = require("./src/config/socket");

// ── Module Routers ────────────────────────────────────────────────────────────
const authRoutes    = require("./src/modules/auth/routes/authRoutes");
const bookingRoutes = require("./src/modules/booking/routes/bookingRoutes");
const paymentRoutes = require("./src/modules/payment/routes/paymentRoutes");
const supportRoutes = require("./src/modules/support/routes/supportRoutes");
const aiRoutes      = require("./src/modules/ai/routes/aiRoutes");
const { stripeWebhook } = require("./src/modules/payment/controllers/paymentController");
const { checkStaffSLAExpirations } = require("./src/utils/assignmentEngine");

// ── Connect to MongoDB ────────────────────────────────────────────────────────
connectDB();

const app = express();
// Render terminates requests at a single trusted proxy before they reach Express.
// This lets req.ip (and express-rate-limit) use the forwarded client IP.
app.set("trust proxy", 1);
const server = http.createServer(app);

// ── Initialize Socket.IO ──────────────────────────────────────────────────────
initSocket(server);

// ── Global Middleware ─────────────────────────────────────────────────────────

// CORS — allow cross-origin requests from Next.js frontend with credentials
const allowedOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  process.env.CLIENT_URL,
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    callback(null, !origin || allowedOrigins.includes(origin));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
}));

// SameSite=None cookies are needed for the Vercel-to-Render API call. Reject
// unsafe browser requests from any other origin to prevent cross-site actions.
const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
app.use((req, res, next) => {
  const origin = req.get("origin");
  if (!origin || safeMethods.has(req.method) || allowedOrigins.includes(origin)) {
    return next();
  }
  return res.status(403).json({ message: "Request origin not allowed." });
});

// Raw body parser — Stripe webhook MUST come BEFORE express.json()
app.post("/payments/webhook", express.raw({ type: "application/json" }), stripeWebhook);

// JSON body parsing for all other routes
app.use(express.json());
app.use(cookieParser());

// ── Mount Module Routes ───────────────────────────────────────────────────────
app.use("/",     aiRoutes);       // /ai/chat (JSON) + /ai/voice (raw audio — handled inside router)
app.use("/auth", authRoutes);
app.use("/",     bookingRoutes); // /services, /slots, /bookings
app.use("/",     supportRoutes); // /tickets
app.use("/payments", paymentRoutes);
app.use("/notifications", require("./src/modules/notification/routes/notificationRoutes"));

// ── Health Check ──────────────────────────────────────────────────────────────
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "serviceon-backend",
    modules: ["auth", "booking", "payment", "support", "notification", "ai"],
    timestamp: new Date().toISOString(),
  });
});

// ── 404 Handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.method} ${req.path} not found.` });
});

// ── Global Error Handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ message: "Internal server error." });
});

// ── Start Server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`🚀 serviceon-backend running on http://localhost:${PORT}`);
  console.log(`   Modules: auth | booking | payment | support | notification | ai`);

  // Start 4-Hour Staff SLA Monitor (checks every 60 seconds)
  setInterval(() => {
    checkStaffSLAExpirations().catch((err) => console.error("SLA monitor error:", err.message));
  }, 60 * 1000);
});
