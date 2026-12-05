const FALLBACK =
  "I found passages that may be related, but I could not write a reliable " +
  "answer from them. Please read the sources below.";

const RETRY_NOTE =
  "\n\nAnswer using only the numbered sources. Copy the relevant wording " +
  "from them. Write complete sentences and end each sentence with the " +
  "source number in square brackets. If the sources do not answer the " +
  "question, reply exactly: Not in my notes.";

function isRefusal(text) {
  return /^\s*not in my notes/i.test(text || "");
}

// Remove common junk that the small model adds to its replies
function cleanReply(text) {
  let t = text || "";
  // 1. source headers copied from the prompt, e.g. (study.txt, position 706)
  t = t.replace(/\([^)]*,\s*position\s+\d+\)/gi, "");
  // 2. "Not in my notes." written after or inside an answer
  t = t.replace(/not in my notes\.?/gi, "");
  // 3. stray marker groups after the last citation, e.g. "[1]. [2] [3]."
  t = t.replace(/(\[\d+\]\.?)\s*(?:\[\d+\]\s*)+\.?\s*$/, "$1");
  // 4. tidy spaces
  return t.replace(/[ \t]+/g, " ").replace(/\s+\n/g, "\n").trim();
}

// True when the reply has almost no real words once [1]-style markers
// are removed, for example "[1] [2] [3]".
function isEmptyAnswer(text) {
  const withoutMarkers = (text || "").replace(/\[\d+\]/g, "");
  const letters = withoutMarkers.match(/\p{L}/gu) || [];
  return letters.length < 15;
}

// Returns a result object, or null if the reply is not usable
function judge(raw) {
  if (isRefusal(raw)) return { kind: "refusal", text: "Not in my notes." };
  const cleaned = cleanReply(raw);
  if (!isEmptyAnswer(cleaned)) return { kind: "answer", text: cleaned };
  return null;
}

async function answerFromNotes(ask, messages) {
  const first = judge(((await ask(messages)) || "").trim());
  if (first) return { ...first, retried: false };

  // One retry with a stricter instruction
  const last = messages[messages.length - 1];
  const retryMessages = [
    ...messages.slice(0, -1),
    { role: "user", content: last.content + RETRY_NOTE },
  ];
  const second = judge(((await ask(retryMessages)) || "").trim());
  if (second) return { ...second, retried: true };

  return { kind: "failed", text: FALLBACK, retried: true };
}

module.exports = {
  answerFromNotes,
  cleanReply,
  isEmptyAnswer,
  isRefusal,
  FALLBACK,
};