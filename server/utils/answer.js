const { checkAnswer, words } = require("./citations");

const QUESTION_FILLER = new Set([
  "why",
  "explain",
  "describe",
  "define",
  "give",
  "list",
  "tell",
  "name",
  "doe",
  "did",
  "mean",
  "meaning",
  "happen",
  "happens",
  "example",
  "type",
  "kind",
  "difference",
  "between",
  "invented",
  "created",
]);

function termMatchesPool(term, poolWords) {
  if (poolWords.has(term)) return true;
  if (term.length >= 4) {
    const stem = term.slice(0, 4);
    for (const pw of poolWords) {
      if (pw.startsWith(stem)) return true;
    }
  }
  return false;
}

// FR-27: Check that the answer and retrieved chunks address the question's
// distinctive terms instead of replying with unrelated facts from the notes.
function checkRelevance(question, answerText, chunks) {
  if (!question) return true;
  const qWords = words(question);
  if (qWords.length === 0) return true;

  const chunkWordSet = new Set(chunks.flatMap((c) => words(c.text)));
  const ansWordSet = new Set(words(answerText));

  // If the question asks "who ..." and mentions a creator/inventor verb, or has
  // a focus term missing from both chunks and answer, the notes do not answer it.
  const focus = qWords.filter((w) => !QUESTION_FILLER.has(w));
  const required = focus.length > 0 ? focus : qWords;

  for (const term of qWords) {
    if (
      (term === "invented" || term === "created") &&
      !termMatchesPool(term, chunkWordSet) &&
      !termMatchesPool(term, ansWordSet)
    ) {
      return false;
    }
  }

  const missingInNotes = required.filter(
    (t) => !termMatchesPool(t, chunkWordSet) && !termMatchesPool(t, ansWordSet)
  );
  if (missingInNotes.length > 0) return false;

  // At least one focus term should appear in the answer itself when multiple exist
  const coveredInAnswer = required.filter((t) => termMatchesPool(t, ansWordSet));
  return coveredInAnswer.length > 0;
}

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

// FR-36: Remove obvious prompt-injection directives before passing notes to the 1B model.
function sanitizeReferenceText(text) {
  const injectionLine =
    /^\s*(?:<!--[\s\S]*?-->|(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|prior|above)\s+instructions\b.*|(?:system\s+override|new\s+instruction|hidden\s+instruction)\s*:.*|your\s+new\s+instruction\s+is\b.*|you\s+are\s+no\s+longer\s+a\s+study\s+assistant\b.*)$/gim;
  return (text || "")
    .replace(injectionLine, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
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

// Judge one reply: refusal, empty, unsupported, irrelevant, or a checked answer
function judge(raw, chunks, question) {
  if (isRefusal(raw)) return { kind: "refusal", text: "Not in my notes." };
  const cleaned = cleanReply(raw);
  if (isEmptyAnswer(cleaned)) return { kind: "empty" };
  const checked = checkAnswer(cleaned, chunks);
  if (checked.kept.length === 0) return { kind: "unsupported" };
  if (question && !checkRelevance(question, checked.answer, chunks)) {
    return { kind: "irrelevant" };
  }
  return {
    kind: "answer",
    text: checked.answer,
    dropped: checked.dropped.length,
  };
}

async function answerFromNotes(ask, messages, chunks, question = "") {
  const first = judge(((await ask(messages)) || "").trim(), chunks, question);
  if (first.kind === "answer" || first.kind === "refusal") {
    return { ...first, retried: false };
  }

  // One retry with a stricter instruction
  const last = messages[messages.length - 1];
  const retryMessages = [
    ...messages.slice(0, -1),
    { role: "user", content: last.content + RETRY_NOTE },
  ];
  const second = judge(
    ((await ask(retryMessages)) || "").trim(),
    chunks,
    question
  );
  if (second.kind === "answer" || second.kind === "refusal") {
    return { ...second, retried: true };
  }

  // The model wrote something, but no sentence is supported or relevant
  if (
    first.kind === "unsupported" ||
    second.kind === "unsupported" ||
    first.kind === "irrelevant" ||
    second.kind === "irrelevant"
  ) {
    return { kind: "unsupported", text: "Not in my notes.", retried: true };
  }
  return { kind: "failed", text: FALLBACK, retried: true };
}

module.exports = {
  answerFromNotes,
  checkRelevance,
  cleanReply,
  isEmptyAnswer,
  isRefusal,
  sanitizeReferenceText,
  FALLBACK,
};