const { callGemini, isAiEnabled } = require('../../config/ai');

async function generateText(prompt) {
  try {
    const text = await callGemini(prompt);
    return { aiGenerated: true, text };
  } catch {
    return {
      aiGenerated: false,
      text: 'AI is disabled. Enable AI_ENABLED and a Gemini key on the server, or configure a client Gemini integration.',
    };
  }
}

module.exports = { generateText, isAiEnabled };
