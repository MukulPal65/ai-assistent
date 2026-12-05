const { checkAnswer } = require("./citations");

const FALLBACK =
  "I found passages that may be related, but I could not write a reliable " +
  "answer from them. Please read the sources below.";

const RETRY_NOTE =
  "\n\nAnswer using only the reference text. Copy the relevant wording " +
  "from it and write complete sentences. If the reference text does not " +
  "answer the question, reply exactly: Not in my notes.";

function isRefusal(text) {
  return /^\s*not in my notes/i.test(text || "");
}

// Remove common junk that the small model adds to its replies
function cleanReply(text) {
  let t = text || "";
  // source headers copied from the prompt, e.g. (study.txt, position 706)
  t = t.replace(/\([^)]*,\s*position\s+\d+\)/gi, "");
  // "Not in my notes." written after or inside an answer
  t = t.replace(/not in my notes\.?/gi, "");
  // tidy spaces
  return t.replace(/[ \t]+/g, " ").replace(/\s+\n/g, "\n").trim();
}

// True when the reply has almost no real words once [1]-style markers
// are removed, for example "[1] [2] [3]".
function isEmptyAnswer(text) {
  const withoutMarkers = (text || "").replace(/\[\d+\]/g, "");
  const letters = withoutMarkers.match(/\p{L}/gu) || [];
  return letters.length < 15;
}

// Judge one reply: refusal, empty, unsupported, or a checked answer
function judge(raw, chunks) {
  if (isRefusal(raw)) return { kind: "refusal", text: "Not in my notes." };
  const cleaned = cleanReply(raw);
  if (isEmptyAnswer(cleaned)) return { kind: "empty" };
  const checked = checkAnswer(cleaned, chunks);
  if (checked.kept.length === 0) return { kind: "unsupported" };
  return {
    kind: "answer",
    text: checked.answer,
    dropped: checked.dropped.length,
  };
}

async function answerFromNotes(ask, messages, chunks) {
  const first = judge(((await ask(messages)) || "").trim(), chunks);
  if (first.kind === "answer" || first.kind === "refusal") {
    return { ...first, retried: false };
  }

  // One retry with a stricter instruction
  const last = messages[messages.length - 1];
  const retryMessages = [
    ...messages.slice(0, -1),
    { role: "user", content: last.content + RETRY_NOTE },
  ];
  const second = judge(((await ask(retryMessages)) || "").trim(), chunks);
  if (second.kind === "answer" || second.kind === "refusal") {
    return { ...second, retried: true };
  }

  // The model wrote something, but no sentence is supported by the notes
  if (first.kind === "unsupported" || second.kind === "unsupported") {
    return { kind: "unsupported", text: "Not in my notes.", retried: true };
  }
  return { kind: "failed", text: FALLBACK, retried: true };
}

module.exports = {
  answerFromNotes,
  cleanReply,
  isEmptyAnswer,
  isRefusal,
  FALLBACK,
};