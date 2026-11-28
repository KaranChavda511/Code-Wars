// src/controllers/geminiController.js
// Request bodies are validated (types, lengths, temperature/token caps) by geminiGenerateRules / geminiChatRules.
import { generateChat, generateText, isConfigured } from "../services/geminiService.js";
import logger from "../utils/logger.js";

const pickOptions = ({ systemInstruction, temperature, maxOutputTokens }) => ({
  systemInstruction,
  temperature,
  maxOutputTokens,
});

const callGemini = async (res, fn) => {
  if (!isConfigured()) {
    return res.status(503).json({ success: false, message: "Gemini is not configured on the server" });
  }
  try {
    return res.status(200).json({ reply: await fn() });
  } catch (error) {
    logger.error(`Gemini upstream error: ${error.message}`);
    return res.status(502).json({ success: false, message: "Gemini upstream error" });
  }
};

export const generate = (req, res) => callGemini(res, () => generateText(req.body.text, pickOptions(req.body)));

export const chat = (req, res) => callGemini(res, () => generateChat(req.body.messages, pickOptions(req.body)));
