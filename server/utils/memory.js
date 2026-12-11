const MemoryItem = require("../models/MemoryItem");
const User = require("../models/User");
const { words } = require("./citations");

const WEAK_PATTERNS = [
  /\b(?:i am|i'm|im)\s+weak\s+(?:in|at|on|with)\s+([^.!?\n]{2,60})/i,
  /\bi\s+(?:struggle|have trouble|get confused)\s+(?:with|in|on|about)\s+([^.!?\n]{2,60})/i,
  /\bi\s+(?:don't|do not)\s+understand\s+([^.!?\n]{2,60})/i,
  /\bi\s+keep\s+forgetting\s+([^.!?\n]{2,60})/i,
  /\bmy\s+weak\s+(?:topic|area|subject)\s+(?:is|:)\s+([^.!?\n]{2,60})/i,
];

const STUDY_PLAN_RE = /\b(weak\s+topics?|what\s+should\s+i\s+(?:study|revise|review)|struggl|remember\s+about\s+me)\b/i;

function extractWeakTopicFromChat(text) {
  const input = (text || "").trim();
  for (const re of WEAK_PATTERNS) {
    const m = input.match(re);
    if (m && m[1]) {
      const cleaned = m[1]
        .replace(/^(the|a|an)\s+/i, "")
        .replace(/\s+(right now|please|today)$/i, "")
        .trim();
      if (cleaned.length >= 2) return cleaned.slice(0, 60);
    }
  }
  return null;
}

async function isMemoryEnabled(userId) {
  const user = await User.findById(userId).select("memoryEnabled").lean();
  return !user || user.memoryEnabled !== false;
}

async function recordWeakTopic(userId, { topic, note = "", source = "manual" }) {
  const cleanTopic = (topic || "").trim();
  if (!cleanTopic) return null;
  if (!(await isMemoryEnabled(userId))) return null;

  const existing = await MemoryItem.findOne({
    user: userId,
    topic: new RegExp(`^${cleanTopic.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
  });

  if (existing) {
    existing.note = note || existing.note;
    existing.source = source;
    await existing.save();
    return existing;
  }

  return MemoryItem.create({
    user: userId,
    topic: cleanTopic,
    note,
    source,
  });
}

function topicWords(topic) {
  return words(
    (topic || "").replace(/\.(txt|md|pdf)$/i, "").replace(/[_-]+/g, " ")
  ).filter((w) => w !== "all" && w !== "note" && w !== "study");
}

function matchMemoryItems(items, question) {
  if (!items || items.length === 0) return [];
  if (STUDY_PLAN_RE.test(question || "")) {
    return items.slice(0, 5);
  }
  const qWords = new Set(words(question || ""));
  return items.filter((item) => {
    const tWords = topicWords(item.topic);
    if (tWords.length === 0) return false;
    return tWords.some((w) => qWords.has(w));
  });
}

async function getRelevantMemory(userId, question) {
  if (!(await isMemoryEnabled(userId))) return [];
  const items = await MemoryItem.find({ user: userId })
    .sort({ updatedAt: -1 })
    .lean();
  return matchMemoryItems(items, question);
}

module.exports = {
  extractWeakTopicFromChat,
  recordWeakTopic,
  matchMemoryItems,
  getRelevantMemory,
  isMemoryEnabled,
};
