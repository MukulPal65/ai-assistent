const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Note = require("../models/Note");
const Chunk = require("../models/chunk");
const Conversation = require("../models/Conversation");
const QuizResult = require("../models/QuizResult");
const MemoryItem = require("../models/MemoryItem");
const auth = require("../middleware/auth");
const { createRateLimiter } = require("../middleware/rateLimit");

const router = express.Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyFn: (req) => req.ip,
  message: "Too many authentication attempts. Please wait a few minutes and try again.",
});

function makeToken(user) {
  return jwt.sign({ userId: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

router.post("/register", authLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password || password.length < 8) {
    return res.status(400).json({
      error: "Email and a password of at least 8 characters are required",
    });
  }
  try {
    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) {
      return res.status(409).json({ error: "Email already registered" });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ email, passwordHash });
    res.status(201).json({ token: makeToken(user), email: user.email });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not register" });
  }
});

router.post("/login", authLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }
  try {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) {
      return res.status(401).json({ error: "Wrong email or password" });
    }
    res.json({ token: makeToken(user), email: user.email });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not log in" });
  }
});

// Delete my account and all of my data (notes, chunks, conversations)
router.delete("/account", auth, async (req, res) => {
  try {
    await Promise.all([
      Chunk.deleteMany({ user: req.userId }),
      Note.deleteMany({ user: req.userId }),
      Conversation.deleteMany({ user: req.userId }),
      QuizResult.deleteMany({ user: req.userId }),
      MemoryItem.deleteMany({ user: req.userId }),
    ]);
    const deleted = await User.findByIdAndDelete(req.userId);
    if (!deleted) {
      return res.status(404).json({ error: "Account not found" });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not delete account" });
  }
});

module.exports = router;