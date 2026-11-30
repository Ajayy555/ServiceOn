"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useSelector } from "react-redux";
import axios from "axios";
import {
  Sparkles, MessageSquare, Mic, MicOff, X, Send, Bot, User,
  Volume2, VolumeX, Loader2, MapPin, CreditCard,
  AlertCircle, ChevronRight, Phone, PhoneOff, Zap
} from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001";

// ── Status label → color map ────────────────────────────────────────────────
const JOB_STATUS_COLORS = {
  unassigned:    "bg-amber-100 text-amber-700",
  assigned:      "bg-blue-100 text-blue-700",
  accepted:      "bg-indigo-100 text-indigo-700",
  "on-the-way":  "bg-purple-100 text-purple-700",
  "in-progress": "bg-cyan-100 text-cyan-700",
  completed:     "bg-emerald-100 text-emerald-700",
  cancelled:     "bg-red-100 text-red-700",
  rejected:      "bg-red-100 text-red-700",
};

// ── Quick prompt chips ───────────────────────────────────────────────────────
const QUICK_CHIPS = [
  { label: "🏠 Cleaning", text: "What deep cleaning services are available and prices?" },
  { label: "🍳 Cooking",  text: "Tell me about personal chef service prices" },
  { label: "🔧 Plumbing", text: "Do you have plumbing emergency repair?" },
  { label: "⚡ AC Repair", text: "What is the price of AC jet service?" },
  { label: "💆 Salon",    text: "Tell me about at-home luxury spa services" },
  { label: "📋 My Orders", text: "Check my latest booking status" },
];

// ── Order Status Card component ──────────────────────────────────────────────
function OrderStatusCard({ data }) {
  if (!data || data.error) return null;
  const colorClass = JOB_STATUS_COLORS[data.jobStatus] || "bg-slate-100 text-slate-700";
  return (
    <div className="mt-2 p-3 bg-white rounded-xl border border-slate-200 shadow-sm text-xs space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-700 truncate">{data.serviceName}</span>
        <span className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${colorClass}`}>
          {data.statusLabel || data.jobStatus}
        </span>
      </div>
      <div className="flex items-center gap-3 text-slate-500">
        <span className="flex items-center gap-1">
          <CreditCard className="w-3 h-3" />
          ₹{data.amountPaid?.toLocaleString("en-IN")} · {data.paymentMode?.toUpperCase()}
        </span>
        <span className={`text-[10px] px-1.5 py-0.5 rounded ${data.paymentStatus === "paid" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
          {data.paymentStatus}
        </span>
      </div>
      {data.assignedStaff && (
        <div className="flex items-center gap-1 text-slate-500">
          <Phone className="w-3 h-3" />
          <span>{data.assignedStaff.name} · {data.assignedStaff.phone}</span>
        </div>
      )}
      {data.address && (
        <div className="flex items-center gap-1 text-slate-400 truncate">
          <MapPin className="w-3 h-3 shrink-0" />
          <span className="truncate">{data.address}</span>
        </div>
      )}
    </div>
  );
}

// ── Payment Link Card component ──────────────────────────────────────────────
function PaymentCard({ data }) {
  if (!data?.checkoutUrl) return null;
  return (
    <div className="mt-2 p-3 bg-gradient-to-br from-indigo-50 to-emerald-50 rounded-xl border border-indigo-200 text-xs space-y-2">
      <div className="flex items-center gap-2 text-indigo-700 font-semibold">
        <CreditCard className="w-3.5 h-3.5" />
        Secure Payment Link Ready
      </div>
      <p className="text-slate-600">Amount: <span className="font-bold text-slate-800">₹{data.amount?.toLocaleString("en-IN")}</span></p>
      <button
        onClick={() => window.open(data.checkoutUrl, "_blank")}
        className="w-full py-2 bg-gradient-to-r from-indigo-600 to-emerald-600 text-white rounded-lg font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
      >
        <Zap className="w-3.5 h-3.5" />
        Pay Now via Stripe
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ── Login Gate Banner ────────────────────────────────────────────────────────
function LoginGateBanner() {
  return (
    <div className="mx-4 mb-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs">
      <div className="flex items-center gap-2 text-amber-700 font-semibold mb-1.5">
        <AlertCircle className="w-3.5 h-3.5" />
        Login Required for Booking
      </div>
      <p className="text-amber-600 mb-2">You must be logged in to confirm bookings 🔐</p>
      <div className="flex gap-2">
        <a
          href="/login"
          className="flex-1 text-center py-1.5 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 transition-colors"
        >
          Login
        </a>
        <a
          href="/register"
          className="flex-1 text-center py-1.5 border border-amber-400 text-amber-700 rounded-lg font-semibold hover:bg-amber-100 transition-colors"
        >
          Register
        </a>
      </div>
    </div>
  );
}

// ── Typing dots ──────────────────────────────────────────────────────────────
function TypingDots() {
  return (
    <div className="flex items-center gap-1 p-3 bg-white rounded-2xl rounded-tl-none border border-slate-200/80 shadow-sm w-fit">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </div>
  );
}

// ── Main Widget ──────────────────────────────────────────────────────────────
export function AIAgentWidget() {
  const { user, isAuthenticated } = useSelector((state) => state.auth);

  const [isOpen, setIsOpen]         = useState(false);
  const [mode, setMode]             = useState("chat"); // "chat" | "call"
  const [messages, setMessages]     = useState([
    {
      role: "assistant",
      content: "Hello! 👋 I'm Priya, your ServiceON AI Assistant.\n\nI can help you browse services, check live discounts, or schedule home services in Chandigarh, Panchkula & Mohali.\n\nHow can I help you today?",
    },
  ]);
  const [input, setInput]           = useState("");
  const [loading, setLoading]       = useState(false);
  const [geoLocation, setGeoLocation] = useState(null);

  // Real-Time Call State (Push-to-Talk)
  const [callActive, setCallActive] = useState(false);
  const [callStatus, setCallStatus] = useState("idle"); // "idle" | "listening" | "thinking" | "speaking"
  const [callDuration, setCallDuration] = useState(0);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [liveCaption, setLiveCaption] = useState("");

  const socketRef = useRef(null);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const audioContextRef = useRef(null);
  const accumulatedTextRef = useRef("");

  const messagesRef = useRef(messages);
  const geoLocationRef = useRef(geoLocation);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    geoLocationRef.current = geoLocation;
  }, [geoLocation]);

  // Auto scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Capture Geolocation once
  useEffect(() => {
    if (isOpen && !geoLocation && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setGeoLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {}
      );
    }
  }, [isOpen]);

  // Initialize Socket.IO connection
  useEffect(() => {
    let socket;
    import("socket.io-client").then(({ io }) => {
      socket = io(API_BASE, {
        withCredentials: true,
        autoConnect: true,
        transports: ["websocket", "polling"],
      });
      socketRef.current = socket;

      socket.on("ai:voice_call_status", ({ status, aiText }) => {
        setCallStatus(status);
        if (aiText) setLiveCaption(aiText);
      });

      socket.on("ai:voice_call_response", async ({ userText, aiText, audioBase64, toolExecuted, toolResult }) => {
        setCallStatus("speaking");
        setLiveCaption(aiText);

        // Append turn to messages
        setMessages((prev) => {
          const next = [...prev];
          if (userText) next.push({ role: "user", content: userText });
          next.push({ role: "assistant", content: aiText, toolExecuted, toolResult });
          return next;
        });

        // Speech synthesis fallback if ElevenLabs is out of credits (402 Payment Required) or fails
        const speakFallback = () => {
          if (!isSpeakerOn || typeof window === "undefined" || !window.speechSynthesis) {
            setCallStatus("idle");
            setLiveCaption("Hold button below to speak 🎙️");
            return;
          }
          try {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(aiText);
            const voices = window.speechSynthesis.getVoices();
            const femaleVoice = voices.find(
              (v) =>
                (v.name.includes("Google") || v.name.includes("Microsoft") || v.name.includes("Natural")) &&
                (v.name.toLowerCase().includes("female") || v.name.toLowerCase().includes("zira") || v.name.toLowerCase().includes("rachel") || v.name.toLowerCase().includes("samantha") || v.name.toLowerCase().includes("hazel"))
            ) || voices.find((v) => v.lang.includes("en-IN") || v.lang.includes("en-US") || v.lang.includes("en"));

            if (femaleVoice) utterance.voice = femaleVoice;
            utterance.rate = 1.0;
            utterance.pitch = 1.05;

            utterance.onend = () => {
              setCallStatus("idle");
              setLiveCaption("Hold button below to speak 🎙️");
            };
            utterance.onerror = () => {
              setCallStatus("idle");
              setLiveCaption("Hold button below to speak 🎙️");
            };
            window.speechSynthesis.speak(utterance);
          } catch (e) {
            console.error("SpeechSynthesis fallback failed:", e);
            setCallStatus("idle");
            setLiveCaption("Hold button below to speak 🎙️");
          }
        };

        // Play audio response if available & speaker on
        if (audioBase64 && isSpeakerOn) {
          try {
            const binaryStr = atob(audioBase64);
            const bytes = new Uint8Array(binaryStr.length);
            for (let i = 0; i < binaryStr.length; i++) {
              bytes[i] = binaryStr.charCodeAt(i);
            }

            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!audioContextRef.current) {
              audioContextRef.current = new AudioContext();
            }

            const decoded = await audioContextRef.current.decodeAudioData(bytes.buffer);
            const source = audioContextRef.current.createBufferSource();
            source.buffer = decoded;
            source.connect(audioContextRef.current.destination);
            source.start();

            source.onended = () => {
              setCallStatus("idle");
              setLiveCaption("Hold button below to speak 🎙️");
            };
          } catch (err) {
            console.warn("AudioContext playback failed, using Web Speech Synthesis fallback:", err.message);
            speakFallback();
          }
        } else {
          speakFallback();
        }
      });
    }).catch((err) => {
      console.warn("Dynamic import of socket.io-client failed:", err.message);
    });

    return () => {
      if (socket) socket.disconnect();
    };
  }, [isSpeakerOn]);

  // Handle Call Duration Timer
  useEffect(() => {
    if (callActive) {
      timerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
      setCallDuration(0);
    }
    return () => clearInterval(timerRef.current);
  }, [callActive]);

  // ── Send Chat Message ──────────────────────────────────────────────────────
  const handleSendMessage = async (text) => {
    const content = (text || input).trim();
    if (!content || loading) return;

    const userMsg = { role: "user", content };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await axios.post(
        `${API_BASE}/ai/chat`,
        {
          messages: updatedMessages.map((m) => ({ role: m.role, content: m.content })),
          geoLocation: geoLocation || null,
        },
        { withCredentials: true }
      );

      const { message, toolExecuted, toolResult } = res.data;

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: message, toolExecuted, toolResult },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Sorry, I ran into an issue. Please try again shortly!" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // ── Push to Talk Handlers ──────────────────────────────────────────────────
  const handleTalkStart = (e) => {
    e.preventDefault();
    if (callStatus !== "idle") return;

    accumulatedTextRef.current = "";
    setLiveCaption("Listening... Speak now 🎙️");
    setCallStatus("listening");

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech Recognition not supported in this browser. Please use Chrome.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let interim = "";
      let final = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript + " ";
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      const text = (final + interim).trim();
      if (text) {
        setLiveCaption(text);
        accumulatedTextRef.current = text;
      }
    };

    recognition.onerror = (e) => {
      console.warn("PTT Speech Recognition Error:", e.error);
    };

    recognition.onend = () => {
      const queryText = accumulatedTextRef.current.trim();
      if (queryText.length > 1) {
        setCallStatus("thinking");
        setLiveCaption("Priya is thinking...");

        if (socketRef.current) {
          socketRef.current.emit("ai:voice_call_query", {
            text: queryText,
            messages: (messagesRef.current || []).map((m) => ({ role: m.role, content: m.content })),
            geoLocation: geoLocationRef.current || null,
          });
        }
      } else {
        setCallStatus("idle");
        setLiveCaption("Hold button below to speak 🎙️");
      }
      recognitionRef.current = null;
    };

    recognition.start();
    recognitionRef.current = recognition;
  };

  const handleTalkEnd = () => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch (err) {
      console.warn("Failed to stop recognition cleanly:", err);
    }
  };

  const startVoiceCall = () => {
    setCallActive(true);
    setMode("call");
    setCallStatus("idle");
    setLiveCaption("Hold button below to speak 🎙️");
  };

  const endVoiceCall = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    setCallActive(false);
    setMode("chat");
    setCallStatus("idle");
    setLiveCaption("");
  };

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const renderMessage = (msg, index) => {
    const isUser = msg.role === "user";
    return (
      <div key={index} className={`flex items-start gap-2 ${isUser ? "flex-row-reverse" : ""}`}>
        <div
          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
            isUser
              ? "bg-gradient-to-br from-slate-600 to-slate-800"
              : "bg-gradient-to-br from-indigo-500 to-emerald-500"
          }`}
        >
          {isUser ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-white" />}
        </div>
        <div className={`max-w-[78%] space-y-1 ${isUser ? "items-end flex flex-col" : ""}`}>
          <div
            className={`p-3 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
              isUser
                ? "bg-gradient-to-br from-indigo-600 to-indigo-700 text-white rounded-tr-none"
                : "bg-white text-slate-800 border border-slate-200/80 shadow-sm rounded-tl-none"
            }`}
          >
            {msg.content}
          </div>
          {!isUser && msg.toolExecuted === "get_order_status" && <OrderStatusCard data={msg.toolResult} />}
          {!isUser && msg.toolExecuted === "generate_payment_link" && <PaymentCard data={msg.toolResult} />}
        </div>
      </div>
    );
  };

  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          id="ai-agent-trigger"
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center gap-3 px-5 py-3.5 rounded-full
                     bg-gradient-to-r from-indigo-600 via-purple-600 to-emerald-500
                     text-white shadow-2xl shadow-indigo-400/40
                     hover:scale-105 hover:shadow-indigo-400/60 transition-all duration-300 font-bold text-sm"
        >
          <Sparkles className="w-5 h-5 animate-pulse" />
          <span>Ask Priya AI</span>
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-white animate-ping" />
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-white" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <div
        id="ai-agent-widget"
        className="w-80 sm:w-96 h-[580px] bg-white rounded-3xl shadow-2xl shadow-indigo-200/50
                   border border-slate-200/60 flex flex-col overflow-hidden
                   animate-in fade-in slide-in-from-bottom-4 duration-300"
      >
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div>
              <h4 className="font-bold text-sm leading-tight">Priya — AI Assistant</h4>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <p className="text-[10px] text-indigo-200">
                  {callActive ? `Call Active (${formatTimer(callDuration)})` : isAuthenticated ? `Hi, ${user?.name || "there"}!` : "AI Voice Call Agent"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {!callActive ? (
              <button
                onClick={startVoiceCall}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-semibold bg-emerald-500 text-white hover:bg-emerald-600 transition-all shadow-md"
              >
                <Phone className="w-3 h-3" /> Voice Call
              </button>
            ) : (
              <button
                onClick={endVoiceCall}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-semibold bg-rose-500 text-white hover:bg-rose-600 transition-all shadow-md"
              >
                <PhoneOff className="w-3 h-3" /> End
              </button>
            )}
            <button
              onClick={() => { if (callActive) endVoiceCall(); setIsOpen(false); }}
              className="p-1.5 hover:bg-white/20 rounded-xl transition-colors"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>

        {/* Login Gate Banner for Guests */}
        {!isAuthenticated && mode === "chat" && (
          <div className="shrink-0 mt-3">
            <LoginGateBanner />
          </div>
        )}

        {/* ── MODE 1: STANDARD CHAT ────────────────────────────────────────── */}
        {mode === "chat" && (
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/80">
            <div className="flex-1 p-4 overflow-y-auto space-y-3 scrollbar-thin scrollbar-thumb-slate-200">
              {messages.map(renderMessage)}
              {loading && (
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <TypingDots />
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {messages.length <= 2 && !loading && (
              <div className="px-3 pb-2 flex gap-1.5 overflow-x-auto scrollbar-none shrink-0">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    onClick={() => handleSendMessage(chip.text)}
                    className="shrink-0 px-2.5 py-1.5 text-[10px] font-medium bg-white border border-slate-200 rounded-full text-slate-600 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50 transition-all whitespace-nowrap shadow-sm"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
              className="p-3 bg-white border-t border-slate-200/80 flex gap-2 shrink-0"
            >
              <input
                id="ai-chat-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything..."
                className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-200 bg-slate-50 transition-all"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                id="ai-chat-send"
                className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center disabled:opacity-40 hover:opacity-90 transition-all shadow-sm"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              </button>
            </form>
          </div>
        )}

        {/* ── MODE 2: PUSH TO TALK VOICE CALL ─────────────────────────────── */}
        {mode === "call" && (
          <div className="flex-1 flex flex-col bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 text-white p-6 justify-between items-center relative overflow-hidden">
            <div className={`absolute w-64 h-64 rounded-full filter blur-3xl opacity-30 transition-all duration-700 ${
              callStatus === "speaking" ? "bg-emerald-500 scale-125" : callStatus === "thinking" ? "bg-amber-500 scale-110 animate-pulse" : callStatus === "listening" ? "bg-red-500 scale-125" : "bg-indigo-500 scale-100"
            }`} />

            {/* Top Call Info */}
            <div className="z-10 text-center space-y-1">
              <span className="px-3 py-1 bg-white/10 backdrop-blur rounded-full text-[10px] font-semibold text-emerald-300 border border-emerald-500/30">
                🟢 Voice Call · {formatTimer(callDuration)}
              </span>
              <h3 className="text-lg font-bold text-white pt-2">Priya — ServiceON</h3>
              <p className="text-xs text-slate-300 font-medium capitalize">
                {callStatus === "speaking" ? "🗣️ Priya is speaking..." : callStatus === "thinking" ? "⏳ Priya is thinking..." : callStatus === "listening" ? "🔴 Recording speech..." : "🎙️ Push to Talk"}
              </p>
            </div>

            {/* Subtitle Captions */}
            <div className="z-10 w-full bg-white/10 backdrop-blur border border-white/10 rounded-2xl p-4 text-center min-h-[80px] flex items-center justify-center">
              <p className="text-xs text-slate-200 italic leading-relaxed line-clamp-3">
                {liveCaption || "Hold the mic button below to talk to Priya."}
              </p>
            </div>

            {/* Push-to-Talk Big Button */}
            <div className="z-10 flex flex-col items-center gap-2">
              <button
                onMouseDown={handleTalkStart}
                onMouseUp={handleTalkEnd}
                onMouseLeave={handleTalkEnd}
                onTouchStart={handleTalkStart}
                onTouchEnd={handleTalkEnd}
                disabled={callStatus === "thinking" || callStatus === "speaking"}
                className={`w-24 h-24 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 select-none ${
                  callStatus === "listening"
                    ? "bg-rose-600 scale-95 ring-8 ring-rose-500/40"
                    : callStatus === "thinking" || callStatus === "speaking"
                    ? "bg-slate-700 opacity-50 cursor-not-allowed"
                    : "bg-gradient-to-tr from-indigo-500 to-purple-600 hover:scale-105 active:scale-95 ring-4 ring-indigo-500/20"
                }`}
              >
                <Mic className="w-10 h-10 text-white" />
              </button>
              <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase select-none">
                {callStatus === "listening"
                  ? "Release to Send"
                  : callStatus === "thinking" || callStatus === "speaking"
                  ? "Priya Responding..."
                  : "Hold to Speak"}
              </span>
            </div>

            {/* Call Action Footer Bar */}
            <div className="z-10 flex items-center gap-8">
              <button
                onClick={endVoiceCall}
                className="w-12 h-12 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg hover:bg-rose-700 transition-all"
              >
                <PhoneOff className="w-5 h-5" />
              </button>

              <button
                onClick={() => setIsSpeakerOn(!isSpeakerOn)}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                  !isSpeakerOn ? "bg-amber-500/80 text-white" : "bg-white/15 text-white hover:bg-white/25"
                }`}
              >
                {!isSpeakerOn ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
