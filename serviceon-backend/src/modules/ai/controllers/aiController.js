const { processGroqChat } = require("../services/groqService");
const { transcribeAudioDeepgram, textToSpeechElevenLabs } = require("../services/voiceService");

// POST /ai/chat — text conversation
const chatWithAI = async (req, res) => {
  try {
    const { messages, geoLocation } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ message: "messages array is required." });
    }

    const aiResult = await processGroqChat(messages, req.user || null, geoLocation || null);
    res.status(200).json(aiResult);

  } catch (error) {
    console.error("❌ AI chat controller error:", error.message);
    res.status(500).json({ message: "AI process error.", error: error.message });
  }
};

// POST /ai/voice — voice conversation pipeline
const voiceWithAI = async (req, res) => {
  try {
    let audioBuffer;
    let priorMessages = [];
    let geoLocation   = null;

    if (Buffer.isBuffer(req.body) && req.body.length > 0) {
      audioBuffer = req.body;
    } else if (req.body?.audioBase64) {
      audioBuffer   = Buffer.from(req.body.audioBase64, "base64");
      priorMessages = req.body.messages    || [];
      geoLocation   = req.body.geoLocation || null;
    } else {
      return res.status(400).json({ message: "Audio buffer or audioBase64 required." });
    }

    // Step 1: Speech-to-Text via Deepgram
    let userText = "";
    try {
      userText = await transcribeAudioDeepgram(audioBuffer);
      console.log("🎤 Voice STT Transcript:", userText);
    } catch (sttErr) {
      console.error("❌ STT Error:", sttErr.message);
      userText = "";
    }

    if (!userText || !userText.trim()) {
      const fallbackMsg = "I couldn't hear clearly. Please try speaking again.";
      const silenceAudio = await textToSpeechElevenLabs(fallbackMsg);
      res.set("Content-Type", "audio/mpeg");
      res.set("X-Transcript", "");
      res.set("X-AI-Text", encodeURIComponent(fallbackMsg));
      res.set("Access-Control-Expose-Headers", "X-Transcript, X-AI-Text, X-Tool-Executed, X-Tool-Result");
      return res.status(200).send(silenceAudio);
    }

    // Step 2: Process conversation with Groq AI + Tools
    const messages = [...priorMessages, { role: "user", content: userText }];
    let aiResponse;
    try {
      aiResponse = await processGroqChat(messages, req.user || null, geoLocation);
    } catch (llmErr) {
      console.error("❌ LLM Error in Voice:", llmErr.message);
      aiResponse = { message: "Priya is experiencing high traffic right now. Please try again shortly.", toolExecuted: null, toolResult: null };
    }

    const aiText = aiResponse.message || "I didn't get that. Please try again.";

    // Step 3: Text-to-Speech via ElevenLabs
    const responseAudio = await textToSpeechElevenLabs(aiText);

    // Always respond with 200 + metadata headers so UI thread updates cleanly
    res.set("Content-Type", "audio/mpeg");
    res.set("X-Transcript",    encodeURIComponent(userText));
    res.set("X-AI-Text",       encodeURIComponent(aiText));
    res.set("X-Tool-Executed", aiResponse.toolExecuted || "");
    res.set("X-Tool-Result",   aiResponse.toolResult ? encodeURIComponent(JSON.stringify(aiResponse.toolResult)) : "");
    res.set("Access-Control-Expose-Headers", "X-Transcript, X-AI-Text, X-Tool-Executed, X-Tool-Result");

    res.status(200).send(responseAudio);

  } catch (error) {
    console.error("❌ Voice controller error:", error.message);
    res.status(500).json({ message: "Voice process error.", error: error.message });
  }
};

module.exports = { chatWithAI, voiceWithAI };
