const Redis = require("ioredis");

// Shared Redis client — used by:
//   auth module     → refresh token store/revoke (graceful degradation if down)
//   booking module  → slot locking (5 min SETEX)
//   notification    → BullMQ job queue (Phase 7)
const redisClient = new Redis(process.env.REDIS_URL || "redis://127.0.0.1:6379", {
  maxRetriesPerRequest: null,
  enableOfflineQueue: false,   // don't queue commands when offline — fail fast
  lazyConnect: false,
  retryStrategy(times) {
    // Back off: 500ms, 1s, 2s, ... capped at 30s — stops flooding console
    const delay = Math.min(500 * Math.pow(2, times - 1), 30000);
    if (times > 10) {
      // After 10 retries (~30s), stop automatic reconnect attempts
      // Redis will reconnect when it becomes available
      return null;
    }
    return delay;
  },
});

redisClient.on("connect", () => {
  console.log("✅ Redis connected:", process.env.REDIS_URL || "redis://127.0.0.1:6379");
});

redisClient.on("error", (err) => {
  // Only log once per connection attempt, not on every failed command
  // Graceful degradation: auth and booking still work without Redis
  if (err.code === "ECONNREFUSED" || err.code === "ENOTFOUND") {
    // Suppress repeated connection errors — only log first time
    if (!redisClient._serviceOnErrorLogged) {
      console.warn("⚠️  Redis not available — running without cache (auth degraded gracefully)");
      redisClient._serviceOnErrorLogged = true;
    }
  } else {
    console.error("❌ Redis error:", err.message);
  }
});

redisClient.on("reconnecting", () => {
  redisClient._serviceOnErrorLogged = false; // Reset so next failure logs once
});

module.exports = redisClient;
