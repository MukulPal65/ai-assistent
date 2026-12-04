const OLLAMA = "http://localhost:11434";

function chunkText(text, size = 500, overlap = 100) {
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    const piece = text.slice(start, start + size).trim();
    if (piece) chunks.push({ text: piece, start });
    if (start + size >= text.length) break;
    start += size - overlap;
  }
  return chunks;
}

async function embed(texts) {
  const res = await fetch(`${OLLAMA}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "nomic-embed-text",
      input: texts,
      keep_alive: 0,
    }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Embedding failed (${res.status}): ${detail}`);
  }
  const data = await res.json();
  return data.embeddings;
}

async function embedInBatches(texts, batchSize = 8) {
  const out = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const vectors = await embed(texts.slice(i, i + batchSize));
    out.push(...vectors);
  }
  return out;
}

function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

module.exports = { chunkText, embed, embedInBatches, cosine };