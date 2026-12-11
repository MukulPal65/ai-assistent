const OLLAMA = "http://localhost:11434";
const DEFAULT_CHUNK_MAX_LEN = Number(process.env.CHUNK_MAX_LEN || 800);

function chunkText(text, maxLen = DEFAULT_CHUNK_MAX_LEN) {
  // 1. paragraphs (split on blank lines), keeping their start offsets
  const paras = [];
  const re = /\S[\s\S]*?(?=\r?\n[ \t]*\r?\n|$)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    paras.push({ text: m[0].trim(), start: m.index });
  }

  // 2. break paragraphs that are too long into sentences
  const units = [];
  for (const p of paras) {
    if (p.text.length <= maxLen) {
      units.push(p);
      continue;
    }
    const sentences =
      p.text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [p.text];
    let cursor = p.start;
    for (const s of sentences) {
      const t = s.trim();
      if (!t) continue;
      const found = text.indexOf(t, cursor);
      const at = found === -1 ? cursor : found;
      for (let i = 0; i < t.length; i += maxLen) {
        units.push({ text: t.slice(i, i + maxLen), start: at + i });
      }
      cursor = at + t.length;
    }
  }

  // 3. attach headings to the paragraph that follows them
  const isHeading = (s) => s.length <= 80 && !/[.!?]$/.test(s);
  const joined = [];
  let pending = null;
  for (const u of units) {
    if (isHeading(u.text)) {
      pending = pending
        ? { text: pending.text + "\n" + u.text, start: pending.start }
        : u;
      continue;
    }
    if (pending) {
      joined.push({ text: pending.text + "\n\n" + u.text, start: pending.start });
      pending = null;
    } else {
      joined.push(u);
    }
  }
  if (pending) joined.push(pending);

  // 4. merge neighbours while they still fit
  const chunks = [];
  let cur = null;
  for (const u of joined) {
    if (cur && cur.text.length + 2 + u.text.length <= maxLen) {
      cur.text += "\n\n" + u.text;
    } else {
      if (cur) chunks.push(cur);
      cur = { text: u.text, start: u.start };
    }
  }
  if (cur) chunks.push(cur);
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