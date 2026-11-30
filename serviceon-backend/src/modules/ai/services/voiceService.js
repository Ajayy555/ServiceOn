const axios = require("axios");

/**
 * transcribeAudioDeepgram — Converts raw audio Buffer (from microphone) to text
 * @param {Buffer} audioBuffer - Audio file bytes (webm, wav, or mp3)
 * @returns {string} Transcribed text
 */
const transcribeAudioDeepgram = async (audioBuffer) => {
  const apiKey = process.env.DEEPGRAM_API_KEY;

  if (!apiKey || apiKey.includes("placeholder")) {
    console.log("🎤 [MOCK DEEPGRAM STT]: Transcribing audio...");
    return "What services do you offer and what are the prices?";
  }

  try {
    const response = await axios.post(
      "https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true",
      audioBuffer,
      {
        headers: {
          Authorization: `Token ${apiKey}`,
          "Content-Type": "audio/webm",
        },
      }
    );

    const transcript =
      response.data?.results?.channels[0]?.alternatives[0]?.transcript || "";
    return transcript;
  } catch (err) {
    console.error("❌ Deepgram STT error:", err.response?.status || err.message);
    throw new Error(`Deepgram STT failed: ${err.message}`);
  }
};

/**
 * textToSpeechElevenLabs — Converts text response to audio buffer
 * @param {string} text - Text to speak
 * @returns {Buffer} Audio MP3 buffer
 */
const textToSpeechElevenLabs = async (text) => {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";

  if (!apiKey || apiKey.includes("placeholder")) {
    console.log("🔊 [MOCK ELEVENLABS TTS]: Generating speech for:", text.slice(0, 50));
    return Buffer.from("");
  }

  try {
    const response = await axios.post(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      },
      {
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
        },
        responseType: "arraybuffer",
      }
    );

    return Buffer.from(response.data);
  } catch (err) {
    console.error("⚠️ ElevenLabs TTS API error:", err.response?.status || err.message);
    // Return empty buffer on TTS error so backend can still deliver text headers cleanly
    return Buffer.from("");
  }
};

module.exports = { transcribeAudioDeepgram, textToSpeechElevenLabs };
