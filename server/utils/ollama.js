const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const CHAT_MODEL = process.env.CHAT_MODEL || "llama3.2:1b";

async function askOllama(messages, options = {}) {
  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages,
      stream: false,
      options: { num_ctx: 2048, temperature: 0.2, ...options },
    }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Ollama ${res.status}: ${detail}`);
  }
  const data = await res.json();
  return (data.message && data.message.content) || "";
}

module.exports = { askOllama, OLLAMA_URL, CHAT_MODEL };
