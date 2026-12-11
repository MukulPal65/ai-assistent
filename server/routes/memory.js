const express = require("express");
const auth = require("../middleware/auth");
const MemoryItem = require("../models/MemoryItem");
const User = require("../models/User");

const router = express.Router();
router.use(auth);

router.get("/", async (req, res) => {
  try {
    const [user, items] = await Promise.all([
      User.findById(req.userId).select("memoryEnabled").lean(),
      MemoryItem.find({ user: req.userId }).sort({ updatedAt: -1 }).lean(),
    ]);
    res.json({
      memoryEnabled: !user || user.memoryEnabled !== false,
      items,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load memory" });
  }
});

router.put("/settings", async (req, res) => {
  const enabled = Boolean(req.body.memoryEnabled);
  try {
    await User.findByIdAndUpdate(req.userId, { memoryEnabled: enabled });
    res.json({ memoryEnabled: enabled });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not update memory setting" });
  }
});

router.post("/", async (req, res) => {
  const topic = (req.body.topic || "").trim();
  const note = (req.body.note || "").trim();
  if (!topic) return res.status(400).json({ error: "topic is required" });
  try {
    const item = await MemoryItem.create({
      user: req.userId,
      topic: topic.slice(0, 80),
      note: note.slice(0, 200),
      source: "manual",
    });
    res.status(201).json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not add memory item" });
  }
});

router.put("/:id", async (req, res) => {
  const topic = (req.body.topic || "").trim();
  const note = (req.body.note || "").trim();
  if (!topic) return res.status(400).json({ error: "topic is required" });
  try {
    const item = await MemoryItem.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { topic: topic.slice(0, 80), note: note.slice(0, 200) },
      { new: true }
    );
    if (!item) return res.status(404).json({ error: "Memory item not found" });
    res.json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not update memory item" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await MemoryItem.findOneAndDelete({
      _id: req.params.id,
      user: req.userId,
    });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not delete memory item" });
  }
});

module.exports = router;
