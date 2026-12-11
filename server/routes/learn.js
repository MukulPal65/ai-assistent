const express = require("express");
const auth = require("../middleware/auth");
const { createRateLimiter } = require("../middleware/rateLimit");
const Chunk = require("../models/chunk");
const Note = require("../models/Note");
const QuizResult = require("../models/QuizResult");
const { askOllama } = require("../utils/ollama");
const { generateQuiz, generateFlashcards } = require("../utils/learn");
const { recordWeakTopic } = require("../utils/memory");

const router = express.Router();
const learnLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  keyFn: (req) => req.userId,
  message: "Too many Learn mode requests. Please wait a moment and try again.",
});

router.use(auth);

async function resolveScope(userId, noteId) {
  const filter = { user: userId };
  let topic = "All notes";
  if (noteId) {
    const note = await Note.findOne({ _id: noteId, user: userId }).lean();
    if (!note) return { error: "Note not found", status: 404 };
    filter.note = note._id;
    topic = note.name;
  }
  const chunks = await Chunk.find(filter).lean();
  if (chunks.length === 0) {
    return { error: "Upload notes first before using Learn mode", status: 400 };
  }
  return { topic, chunks };
}

function clampCount(raw) {
  const n = Number(raw || 4);
  if (!Number.isFinite(n)) return 4;
  return Math.max(1, Math.min(5, Math.round(n)));
}

router.post("/quiz", learnLimiter, async (req, res) => {
  try {
    const scope = await resolveScope(req.userId, req.body.noteId);
    if (scope.error) return res.status(scope.status).json({ error: scope.error });

    const items = await generateQuiz(
      askOllama,
      scope.chunks,
      clampCount(req.body.count)
    );
    if (items.length === 0) {
      return res.status(502).json({
        error: "Could not generate a grounded quiz from those notes. Try again.",
      });
    }
    res.json({ topic: scope.topic, items });
  } catch (err) {
    console.error("Quiz generation error:", err.message);
    res.status(502).json({ error: "Could not generate quiz. Is Ollama running?" });
  }
});

router.post("/flashcards", learnLimiter, async (req, res) => {
  try {
    const scope = await resolveScope(req.userId, req.body.noteId);
    if (scope.error) return res.status(scope.status).json({ error: scope.error });

    const items = await generateFlashcards(
      askOllama,
      scope.chunks,
      clampCount(req.body.count)
    );
    if (items.length === 0) {
      return res.status(502).json({
        error: "Could not generate flashcards from those notes. Try again.",
      });
    }
    res.json({ topic: scope.topic, items });
  } catch (err) {
    console.error("Flashcard generation error:", err.message);
    res.status(502).json({ error: "Could not generate flashcards. Is Ollama running?" });
  }
});

router.post("/results", async (req, res) => {
  const topic = (req.body.topic || "All notes").trim();
  const score = Number(req.body.score);
  const total = Number(req.body.total);
  if (
    !Number.isFinite(score) ||
    !Number.isFinite(total) ||
    total < 1 ||
    score < 0 ||
    score > total
  ) {
    return res.status(400).json({ error: "Invalid score or total" });
  }
  try {
    const saved = await QuizResult.create({
      user: req.userId,
      topic,
      score,
      total,
    });
    if (score / total < 0.7) {
      const pct = Math.round((score / total) * 100);
      await recordWeakTopic(req.userId, {
        topic,
        note: `Quiz score: ${score}/${total} (${pct}%)`,
        source: "quiz",
      });
    }
    res.status(201).json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not save quiz result" });
  }
});

router.get("/results", async (req, res) => {
  try {
    const results = await QuizResult.find({ user: req.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const map = new Map();
    for (const r of results) {
      const pct = Math.round((r.score / r.total) * 100);
      const cur = map.get(r.topic);
      if (!cur) {
        map.set(r.topic, {
          topic: r.topic,
          attempts: 1,
          lastScore: r.score,
          lastTotal: r.total,
          bestPct: pct,
          totalCorrect: r.score,
          totalQuestions: r.total,
        });
      } else {
        cur.attempts += 1;
        cur.bestPct = Math.max(cur.bestPct, pct);
        cur.totalCorrect += r.score;
        cur.totalQuestions += r.total;
      }
    }

    res.json({
      results,
      byTopic: Array.from(map.values()),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load quiz results" });
  }
});

module.exports = router;
