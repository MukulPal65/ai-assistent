// Matches each sentence of an answer against the retrieved chunks,
// adds the right [n] marker, and drops sentences no chunk supports.

const STOP = new Set(
  ("a an the and or of to in on for with is are was were be been it its " +
    "this that these those as at by from can may also such than then which " +
    "who whom what when where how not no into their there has have had will " +
    "would should could very more most other many some any each both").split(" ")
);

function words(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
    .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w))
    .filter((w) => w.length > 2 && !STOP.has(w));
}

function splitSentences(text) {
  const cleaned = text
    .replace(/\[\d+\]/g, " ")
    .replace(/^\s*(?:\d+[.)]|[-*\u2022])\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  const parts = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  return parts.map((s) => s.trim()).filter(Boolean);
}

const NEGATION_WORDS = new Set([
  "not",
  "no",
  "never",
  "cannot",
  "without",
  "none",
  "neither",
  "nor",
  "lack",
  "lacks",
  "lacking",
]);

const REDUCTION_WORDS = new Set([
  "reduction",
  "reduce",
  "reduces",
  "reduced",
  "reducing",
  "minimize",
  "minimizes",
  "minimized",
  "prevent",
  "prevents",
  "prevented",
  "eliminate",
  "eliminates",
  "eliminated",
  "avoid",
  "avoids",
  "avoided",
  "decrease",
  "decreases",
  "decreased",
]);

const POSITIVE_FRAMING = new Set([
  "advantage",
  "advantages",
  "benefit",
  "benefits",
  "good",
  "helpful",
  "improve",
  "improves",
]);

function rawTokens(text) {
  return (text || "")
    .toLowerCase()
    .replace(/\b(can't|won't|don't|doesn't|didn't|isn't|aren't|wasn't|weren't)\b/g, " not ")
    .match(/[\p{L}\p{N}]+/gu) || [];
}

function hasPolarityConflict(sentence, chunkText) {
  const ansWords = words(sentence);
  if (ansWords.length < 2) return false;
  const ansSet = new Set(ansWords);

  // Compare against the chunk sentence with the highest word overlap.
  let bestChunkSent = "";
  let bestOverlap = 0;
  for (const cs of splitSentences(chunkText)) {
    const cWords = words(cs);
    const overlap = cWords.filter((w) => ansSet.has(w)).length;
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestChunkSent = cs;
    }
  }
  if (bestOverlap < 2) return false;

  const ansRaw = rawTokens(sentence);
  const chunkRaw = rawTokens(bestChunkSent);

  const ansHasNeg = ansRaw.some((t) => NEGATION_WORDS.has(t));
  const chunkHasNeg = chunkRaw.some((t) => NEGATION_WORDS.has(t));
  if (ansHasNeg !== chunkHasNeg) return true;

  const chunkHasReduction = chunkRaw.some((t) => REDUCTION_WORDS.has(t));
  const ansHasReduction = ansRaw.some((t) => REDUCTION_WORDS.has(t));
  const ansHasPositive = ansRaw.some((t) => POSITIVE_FRAMING.has(t));
  if (chunkHasReduction && !ansHasReduction && ansHasPositive) return true;

  return false;
}

function checkAnswer(text, chunks, minSupport = 0.7) {
  const chunkWords = chunks.map((c) => new Set(words(c.text)));
  const kept = [];
  const dropped = [];
  const seen = new Set();

  for (const sentence of splitSentences(text)) {
    const key = sentence.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const w = words(sentence);
    if (w.length < 2) {
      dropped.push({ sentence, support: 0, reason: "too_short" });
      continue;
    }
    let best = -1;
    let bestScore = 0;
    chunkWords.forEach((set, i) => {
      const score = w.filter((x) => set.has(x)).length / w.length;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best >= 0 && bestScore >= minSupport) {
      if (hasPolarityConflict(sentence, chunks[best].text)) {
        dropped.push({
          sentence,
          support: Number(bestScore.toFixed(2)),
          reason: "contradiction",
        });
      } else {
        kept.push({ sentence, n: best + 1, support: Number(bestScore.toFixed(2)) });
      }
    } else {
      dropped.push({
        sentence,
        support: Number(bestScore.toFixed(2)),
        reason: "low_support",
      });
    }
  }

  const answer = kept.map((k) => `${k.sentence} [${k.n}]`).join(" ");
  return { answer, kept, dropped };
}

module.exports = { checkAnswer, splitSentences, words, hasPolarityConflict };