const axios = require("axios");
const Category = require("../../booking/models/Category");
const Service  = require("../../booking/models/Service");
const Slot     = require("../../booking/models/Slot");
const Booking  = require("../../booking/models/Booking");
const Payment  = require("../../payment/models/Payment");
const stripe   = require("stripe")(process.env.STRIPE_SECRET_KEY);
const { runAutoAssignment } = require("../../../utils/assignmentEngine");

const GROQ_API_URL   = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL     = "llama-3.1-8b-instant";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent";

// ── In-memory service cache ──────────────────────────────────────────────────
let _servicesCache = null;
let _servicesCacheAt = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

const getCachedServices = async () => {
  if (_servicesCache && Date.now() - _servicesCacheAt < CACHE_TTL_MS) {
    return _servicesCache;
  }
  const services = await Service.find({ active: true }).select(
    "_id name basePrice discountPercent category description rating reviewCount features"
  );
  _servicesCache = services.filter((s) => s && s._id && s.name).map((s) => ({
    _id:             s._id,
    name:            s.name,
    category:        s.category       || "other",
    description:     s.description    || "",
    basePrice:       s.basePrice      || 0,
    discountPercent: s.discountPercent ?? 20,
    onlinePrice:     Math.round((s.basePrice || 0) * (1 - (s.discountPercent ?? 20) / 100)),
    codPrice:        s.basePrice      || 0,
    rating:          s.rating         || 0,
    reviewCount:     s.reviewCount    || 0,
    features:        s.features       || [],
  }));
  _servicesCacheAt = Date.now();
  return _servicesCache;
};

const invalidateServicesCache = () => { _servicesCache = null; };

// ── Rolling window — only send last N messages to prevent token limits ──────
const CONTEXT_WINDOW = 6;

const windowMessages = (messages) => {
  if (messages.length <= CONTEXT_WINDOW) return messages;
  return messages.slice(-CONTEXT_WINDOW);
};

// ── Compress tool results for context ────────────────────────────────────────
const compressToolResult = (toolName, fullResult) => {
  try {
    const parsed = JSON.parse(fullResult);
    if (toolName === "get_services" && Array.isArray(parsed)) {
      return JSON.stringify(parsed.map((s) => ({
        _id: s._id, name: s.name, category: s.category,
        onlinePrice: s.onlinePrice, codPrice: s.codPrice,
      })));
    }
    if (toolName === "get_categories" && Array.isArray(parsed)) {
      return JSON.stringify(parsed.map((c) => ({ name: c.name, slug: c.slug })));
    }
    if (toolName === "get_available_slots" && Array.isArray(parsed)) {
      return JSON.stringify(parsed.map((sl) => ({ _id: sl._id, startTime: sl.startTime, endTime: sl.endTime })));
    }
    return fullResult;
  } catch {
    return fullResult;
  }
};

// ── Detect Hindi / Hinglish ──────────────────────────────────────────────────
const isHindi = (text) => /[\u0900-\u097F]/.test(text) || /\b(kya|kaise|batao|hai|hoon|kar|karo|bataiye|chahiye)\b/i.test(text);

const detectLang = (messages) => {
  const recentUser = messages.filter((m) => m.role === "user").slice(-3);
  return recentUser.some((m) => isHindi(m.content)) ? "hinglish" : "english";
};

// ── Tool Definitions ──────────────────────────────────────────────────────────
const AI_TOOLS = [
  {
    type: "function",
    function: {
      name: "get_services",
      description: "Fetch real-time active home services with live IDs, names, categories, descriptions, base and discounted prices. ALWAYS call when user asks about services, prices, or recommendations.",
      parameters: {
        type: "object",
        properties: {
          category: { type: "string", description: "Optional slug filter: cleaning | cooking | plumbing | salon | electrical" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_categories",
      description: "Fetch dynamic list of service categories offered by ServiceON with discount info.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "get_available_slots",
      description: "Get available time slots for a service on a specified date.",
      parameters: {
        type: "object",
        properties: {
          serviceId: { type: "string" },
          date:      { type: "string", description: "YYYY-MM-DD" },
        },
        required: ["serviceId", "date"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "calculate_price_summary",
      description: "Calculate final price breakdown with discount. Call before confirming a booking.",
      parameters: {
        type: "object",
        properties: {
          serviceId:   { type: "string" },
          paymentMode: { type: "string", enum: ["online", "cod"] },
        },
        required: ["serviceId", "paymentMode"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_booking",
      description: "Create a booking ONLY after user confirms price and says YES. User must be logged in.",
      parameters: {
        type: "object",
        properties: {
          serviceId:   { type: "string" },
          slotId:      { type: "string" },
          paymentMode: { type: "string", enum: ["online", "cod"] },
          addressText: { type: "string" },
          addressLat:  { type: "number" },
          addressLng:  { type: "number" },
        },
        required: ["serviceId", "slotId", "paymentMode", "addressText", "addressLat", "addressLng"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_order_status",
      description: "Get current booking/job status.",
      parameters: {
        type: "object",
        properties: {
          bookingId: { type: "string" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_payment_link",
      description: "Generate Stripe checkout URL for an online-payment booking.",
      parameters: {
        type: "object",
        properties: { bookingId: { type: "string" } },
        required: ["bookingId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_payment_status",
      description: "Check payment status for a booking.",
      parameters: {
        type: "object",
        properties: { bookingId: { type: "string" } },
        required: ["bookingId"],
      },
    },
  },
];

// Map OpenAI/Groq Tool Format to Gemini Function Declarations (uppercase types)
const mapToolsToGemini = (tools) => {
  return tools.map((t) => {
    const fn = t.function;
    const properties = {};
    if (fn.parameters?.properties) {
      for (const [key, prop] of Object.entries(fn.parameters.properties)) {
        properties[key] = {
          type:        prop.type.toUpperCase(),
          description: prop.description || "",
        };
        if (prop.enum) {
          properties[key].enum = prop.enum;
        }
      }
    }
    return {
      name:        fn.name,
      description: fn.description,
      parameters: {
        type:       "OBJECT",
        properties,
        required:   fn.parameters?.required || [],
      },
    };
  });
};

// ── Tool Executor ─────────────────────────────────────────────────────────────
const executeToolCall = async (name, argsJson, user) => {
  let args = {};
  try {
    args = typeof argsJson === "string" ? JSON.parse(argsJson || "{}") : argsJson;
  } catch {
    return JSON.stringify({ error: "Invalid tool arguments." });
  }

  try {
    if (name === "get_services") {
      const all = await getCachedServices();
      console.log("🔍 get_services all:", all);
      const filtered = args.category && all
        ? all.filter((s) => s && s.category === args.category)
        : (all || []);
      if (!filtered.length) return JSON.stringify({ message: "No services found." });
      return JSON.stringify(filtered);
    }

    if (name === "get_categories") {
      const cats = await Category.find({ active: true }).select("name slug defaultDiscountPercent description");
      return JSON.stringify(cats);
    }

    if (name === "get_available_slots") {
      const slots = await Slot.find({
        serviceId: args.serviceId,
        date:      new Date(args.date),
        status:    "available",
      }).select("_id startTime endTime date");
      return slots.length
        ? JSON.stringify(slots)
        : JSON.stringify({ message: "No slots available on this date." });
    }

    if (name === "calculate_price_summary") {
      const service = await Service.findById(args.serviceId);
      if (!service) return JSON.stringify({ error: "Service not found." });
      const discPct    = args.paymentMode === "online" ? (service.discountPercent || 20) : 0;
      const discAmt    = Math.round((service.basePrice * discPct) / 100);
      const finalPrice = service.basePrice - discAmt;
      return JSON.stringify({
        serviceName:        service.name,
        basePrice:          service.basePrice,
        paymentMode:        args.paymentMode,
        discountPercent:    discPct,
        discountAmount:     discAmt,
        finalAmountPayable: finalPrice,
      });
    }

    if (name === "create_booking") {
      if (!user?.userId) return JSON.stringify({ error: "NOT_AUTHENTICATED" });
      const service = await Service.findById(args.serviceId);
      if (!service) return JSON.stringify({ error: "Service not found." });
      const discPct   = args.paymentMode === "online" ? (service.discountPercent || 20) : 0;
      const discAmt   = Math.round((service.basePrice * discPct) / 100);
      const custPrice = service.basePrice - discAmt;
      const staffPay  = Math.round(custPrice * (1 - (service.commissionPercent || 20) / 100));
      const booking   = await Booking.create({
        userId: user.userId, serviceId: args.serviceId, slotId: args.slotId,
        address: { text: args.addressText, lat: args.addressLat, lng: args.addressLng },
        paymentMode: args.paymentMode, discountApplied: discPct,
        customerPaidAmount: custPrice, staffPayoutAmount: staffPay,
      });
      runAutoAssignment(booking).catch((e) => console.error("Assignment err:", e.message));
      return JSON.stringify({
        success: true, bookingId: booking._id.toString(),
        serviceName: service.name, paymentMode: args.paymentMode,
        amountPayable: custPrice, jobStatus: booking.jobStatus,
      });
    }

    if (name === "get_order_status") {
      if (!user?.userId) return JSON.stringify({ error: "NOT_AUTHENTICATED" });
      const query = args.bookingId ? { _id: args.bookingId, userId: user.userId } : { userId: user.userId };
      const booking = await Booking.findOne(query)
        .sort({ createdAt: -1 })
        .populate("serviceId", "name")
        .populate("assignedStaffId", "name phone");
      if (!booking) return JSON.stringify({ message: "No bookings found." });
      const STATUS_LABEL = {
        unassigned: "🔍 Finding professional", assigned: "✅ Staff assigned",
        accepted: "👍 Accepted", "on-the-way": "🚗 On the way",
        "in-progress": "🔧 In progress", completed: "✅ Completed",
        cancelled: "❌ Cancelled", rejected: "❌ Rejected",
      };
      return JSON.stringify({
        bookingId: booking._id, serviceName: booking.serviceId?.name,
        jobStatus: booking.jobStatus, statusLabel: STATUS_LABEL[booking.jobStatus],
        paymentStatus: booking.paymentStatus, paymentMode: booking.paymentMode,
        amountPaid: booking.customerPaidAmount, address: booking.address?.text,
        assignedStaff: booking.assignedStaffId
          ? { name: booking.assignedStaffId.name, phone: booking.assignedStaffId.phone }
          : null,
      });
    }

    if (name === "generate_payment_link") {
      if (!user?.userId) return JSON.stringify({ error: "NOT_AUTHENTICATED" });
      const booking = await Booking.findOne({ _id: args.bookingId, userId: user.userId })
        .populate("serviceId", "name discountPercent");
      if (!booking) return JSON.stringify({ error: "Booking not found." });
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"], mode: "payment",
        line_items: [{
          price_data: {
            currency: "inr",
            unit_amount: Math.round(booking.customerPaidAmount * 100),
            product_data: { name: booking.serviceId?.name || "ServiceON Service" },
          },
          quantity: 1,
        }],
        metadata: { bookingId: booking._id.toString(), userId: user.userId.toString() },
        success_url: `${process.env.STRIPE_SUCCESS_URL || "http://localhost:3001/payment/success"}?bookingId=${booking._id}`,
        cancel_url:  `${process.env.STRIPE_CANCEL_URL  || "http://localhost:3001"}?bookingId=${booking._id}`,
      });
      await Payment.create({ bookingId: booking._id, stripeSessionId: session.id, amount: booking.customerPaidAmount, status: "pending" });
      return JSON.stringify({ success: true, checkoutUrl: session.url, sessionId: session.id, amount: booking.customerPaidAmount });
    }

    if (name === "get_payment_status") {
      if (!user?.userId) return JSON.stringify({ error: "NOT_AUTHENTICATED" });
      const payment = await Payment.findOne({ bookingId: args.bookingId });
      if (!payment) return JSON.stringify({ message: "No payment record." });
      return JSON.stringify({ paymentStatus: payment.status, amount: payment.amount });
    }

    return JSON.stringify({ error: `Unknown tool: ${name}` });
  } catch (err) {
    console.error(`❌ Tool execution error:`, err.stack || err.message);
    return JSON.stringify({ error: `Tool execution failed: ${err.message}` });
  }
};

// ── System Instructions ──────────────────────────────────────────────────────
const getSystemInstructionText = (user, geoLocation, lang) => {
  const isLoggedIn = !!(user?.userId);
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  const langInstruction = lang === "hinglish"
    ? "Language: Hinglish (Hindi+English mix). Be warm and helpful."
    : "Language: English ONLY by default. Respond in clear, friendly English. Do NOT use Hinglish/Hindi unless the user asks in Hindi.";

  return `You are Priya, ServiceON's AI Assistant for Chandigarh/Tricity, India.
${langInstruction} Keep responses concise (2-4 lines).
CONTEXT: LoginStatus=${isLoggedIn ? "LOGGED_IN" : "GUEST"} | Today=${today} | Serviceable Cities: Chandigarh, Panchkula, Mohali, Zirakpur, Kharar.
${geoLocation ? `User Location: Lat ${geoLocation.lat?.toFixed(3)}, Lng ${geoLocation.lng?.toFixed(3)}` : ""}

CRITICAL: You MUST call \`get_categories()\` or \`get_services()\` to get real-time services and prices. NEVER make up prices.
AUTH RULE: Guests cannot book. If guest tries to book, say: "Please login first to book. [Login](/login) | [Register](/register)"`.trim();
};

// ── Main unified processGroqChat ──────────────────────────────────────────────
const processGroqChat = async (messages, user, geoLocation) => {
  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey   = process.env.GROQ_API_KEY;
  const lang      = detectLang(messages);
  const windowedMessages = windowMessages(messages);
  const systemText = getSystemInstructionText(user, geoLocation, lang);

  // ── PROVIDER A: Google Gemini 1.5 Flash (If Key Configured) ─────────────────
  if (geminiKey && !geminiKey.includes("placeholder")) {
    try {
      console.log("⚡ [GEMINI AI]: Using Google Gemini for low latency & high rate limits");

      // Format messages for Gemini API
      let contents = windowedMessages.map((m) => {
        const parts = [{ text: m.content || "" }];
        return {
          role: m.role === "assistant" ? "model" : m.role,
          parts,
        };
      });

      const payload = {
        contents,
        systemInstruction: { parts: [{ text: systemText }] },
        tools: [{ functionDeclarations: mapToolsToGemini(AI_TOOLS) }],
      };

      let response = await axios.post(`${GEMINI_API_URL}?key=${geminiKey}`, payload);
      let candidate = response.data?.candidates?.[0];
      let responseMessage = candidate?.content;
      let functionCalls = responseMessage?.parts?.filter((p) => p.functionCall);

      let runningContents = [...contents];
      let lastToolName   = null;
      let lastToolResult = null;
      let iterations     = 0;

      while (functionCalls && functionCalls.length > 0 && iterations < 3) {
        iterations++;

        // Add assistant's call turn
        runningContents.push(responseMessage);

        const partsResponses = [];
        for (const call of functionCalls) {
          const fnName = call.functionCall.name;
          const fnArgs = call.functionCall.args;
          console.log(`🔧 [GEMINI tool]: Executing ${fnName}`);

          const result = await executeToolCall(fnName, fnArgs, user);
          const compressed = compressToolResult(fnName, result);

          partsResponses.push({
            functionResponse: {
              name:     fnName,
              response: { output: compressed },
            },
          });

          lastToolName   = fnName;
          lastToolResult = result;
        }

        // Add tool response turn
        runningContents.push({
          role:  "function",
          parts: partsResponses,
        });

        // Request again
        const followUpPayload = {
          contents:          runningContents,
          systemInstruction: { parts: [{ text: systemText }] },
          tools:             [{ functionDeclarations: mapToolsToGemini(AI_TOOLS) }],
        };

        response = await axios.post(`${GEMINI_API_URL}?key=${geminiKey}`, followUpPayload);
        candidate = response.data?.candidates?.[0];
        responseMessage = candidate?.content;
        functionCalls = responseMessage?.parts?.filter((p) => p.functionCall);
      }

      const finalParts = responseMessage?.parts || [];
      const textPart = finalParts.find((p) => p.text);
      const textResponse = textPart ? textPart.text : "How can I help you with ServiceON services today?";

      let parsedToolResult = null;
      if (lastToolResult) {
        try { parsedToolResult = JSON.parse(lastToolResult); } catch { /* ignore */ }
      }

      return {
        message:      textResponse,
        toolExecuted: lastToolName,
        toolResult:   parsedToolResult,
      };

    } catch (geminiErr) {
      console.error("❌ Gemini API failed, falling back to Groq:", geminiErr.message);
    }
  }

  // ── PROVIDER B: Groq Llama 3.1 ─────────────────────────────────────────────
  if (!groqKey || groqKey.includes("placeholder")) {
    return { message: "Hello! I'm Priya, ServiceON AI Assistant. Please configure GROQ_API_KEY or GEMINI_API_KEY in .env." };
  }

  const systemPrompt = { role: "system", content: systemText };
  const headers = { Authorization: `Bearer ${groqKey}`, "Content-Type": "application/json" };

  try {
    const response = await axios.post(GROQ_API_URL, {
      model:       GROQ_MODEL,
      messages:    [systemPrompt, ...windowedMessages],
      tools:       AI_TOOLS,
      tool_choice: "auto",
      temperature: 0.3,
      max_tokens:  800,
    }, { headers });

    let choice = response.data.choices[0].message;

    let runningMessages = [...windowedMessages];
    let lastToolName    = null;
    let lastToolResult  = null;
    let iterations      = 0;

    while (choice.tool_calls?.length > 0 && iterations < 3) {
      iterations++;

      const toolResultMsgs = [];
      for (const toolCall of choice.tool_calls) {
        const fullResult = await executeToolCall(toolCall.function.name, toolCall.function.arguments, user);
        console.log(`🔧 [GROQ tool]: Executing ${toolCall.function.name}`);

        const compressed = compressToolResult(toolCall.function.name, fullResult);

        toolResultMsgs.push({
          role:         "tool",
          tool_call_id: toolCall.id,
          content:      compressed,
        });

        lastToolName   = toolCall.function.name;
        lastToolResult = fullResult;
      }

      runningMessages = [
        ...runningMessages,
        choice,
        ...toolResultMsgs,
      ];

      const followUp = await axios.post(GROQ_API_URL, {
        model:       GROQ_MODEL,
        messages:    [systemPrompt, ...runningMessages],
        tools:       AI_TOOLS,
        tool_choice: "auto",
        temperature: 0.3,
        max_tokens:  800,
      }, { headers });

      choice = followUp.data.choices[0].message;
    }

    let parsedToolResult = null;
    if (lastToolResult) {
      try { parsedToolResult = JSON.parse(lastToolResult); } catch { /* ignore */ }
    }

    return {
      message:      choice.content || "How can I assist you with ServiceON services today?",
      toolExecuted: lastToolName,
      toolResult:   parsedToolResult,
    };

  } catch (error) {
    const status = error.response?.status;
    console.error("❌ Groq process error:", status || error.message);

    if (status === 429) {
      return {
        message: "Priya is receiving many requests right now! Please wait a few seconds and try again.",
        toolExecuted: null,
        toolResult: null,
      };
    }
    throw error;
  }
};

module.exports = { processGroqChat, invalidateServicesCache };
