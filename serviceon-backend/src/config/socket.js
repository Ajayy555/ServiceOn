const { Server } = require("socket.io");
const cookie = require("cookie");
const { verifyAccessToken } = require("../utils/token");

let io = null;

/**
 * initSocket — Attaches Socket.IO to the Node.js HTTP server.
 * Supports optional auth so guest users can also interact with AI Agent.
 */
const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: ["http://localhost:3000", "http://127.0.0.1:3000", process.env.CLIENT_URL].filter(Boolean),
      credentials: true,
    },
  });

  // Socket authentication middleware (optional auth)
  io.use((socket, next) => {
    try {
      const rawCookies = socket.handshake.headers.cookie;
      if (!rawCookies) {
        socket.user = null;
        return next();
      }

      const parsedCookies = cookie.parse(rawCookies);
      const token = parsedCookies.accessToken;

      if (!token) {
        socket.user = null;
        return next();
      }

      const decoded = verifyAccessToken(token);
      socket.user = { userId: decoded.userId, role: decoded.role, name: decoded.name };
      next();
    } catch {
      socket.user = null; // Degrade gracefully for guests
      next();
    }
  });

  io.on("connection", (socket) => {
    const user = socket.user;
    const userId = user?.userId || null;
    const role   = user?.role   || "guest";
    console.log(`⚡ Socket connected: User ${userId || "Guest"} (${role}) | Socket ID: ${socket.id}`);

    if (userId) {
      socket.join(`user:${userId}`);
      if (role === "staff") socket.join(`staff:${userId}`);
      if (["admin", "ops", "support"].includes(role)) socket.join("admin");
    }

    // Support ticket rooms
    socket.on("join:ticket", (data) => {
      const ticketId = typeof data === "object" && data !== null ? data.ticketId : data;
      socket.join(`ticket:${ticketId}`);
    });

    socket.on("leave:ticket", (data) => {
      const ticketId = typeof data === "object" && data !== null ? data.ticketId : data;
      socket.leave(`ticket:${ticketId}`);
    });

    socket.on("chat:typing", ({ ticketId, isTyping }) => {
      socket.to(`ticket:${ticketId}`).emit("chat:typing", { userId, isTyping });
    });

    // ── Real-Time Voice Call Socket Handler ──────────────────────────────────
    // Minimal latency streaming voice call interaction over WebSockets
    socket.on("ai:voice_call_query", async (data) => {
      try {
        const { text, messages, geoLocation } = data || {};
        if (!text || !text.trim()) return;

        socket.emit("ai:voice_call_status", { status: "thinking" });

        const { processGroqChat } = require("../modules/ai/services/groqService");
        const { textToSpeechElevenLabs } = require("../modules/ai/services/voiceService");

        const fullMessages = [
          ...(messages || []),
          { role: "user", content: text },
        ];

        // Process Groq LLM + Tool Execution
        const aiResult = await processGroqChat(fullMessages, socket.user || null, geoLocation || null);
        const aiText   = aiResult.message || "I didn't capture that. Could you repeat?";

        socket.emit("ai:voice_call_status", { status: "speaking", aiText });

        // Synthesize voice via ElevenLabs
        const audioBuffer = await textToSpeechElevenLabs(aiText);
        const audioBase64  = audioBuffer && audioBuffer.length > 0
          ? audioBuffer.toString("base64")
          : "";

        socket.emit("ai:voice_call_response", {
          userText:     text,
          aiText:       aiText,
          audioBase64:  audioBase64,
          toolExecuted: aiResult.toolExecuted || null,
          toolResult:   aiResult.toolResult   || null,
        });

      } catch (err) {
        console.error("❌ Socket Voice Error:", err.message);
        socket.emit("ai:voice_call_response", {
          userText: data?.text || "",
          aiText: "Priya is experiencing high demand. Please try again shortly.",
          audioBase64: "",
          toolExecuted: null,
          toolResult: null,
        });
      }
    });

    socket.on("disconnect", () => {
      console.log(`🔌 Socket disconnected: User ${userId || "Guest"}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) throw new Error("Socket.io is not initialized!");
  return io;
};

module.exports = { initSocket, getIO };
