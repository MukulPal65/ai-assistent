const express = require("express");
const multer = require("multer");
const pdfParse = require("pdf-parse/lib/pdf-parse");
const auth = require("../middleware/auth");
const Note = require("../models/Note");
const Chunk = require("../models/chunk");
const { chunkText, embed, embedInBatches, cosine } = require("../utils/rag");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function uploadFile(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (err) {
      const msg =
        err.code === "LIMIT_FILE_SIZE"
          ? "File too large (max 5 MB)"
          : "Upload failed";
      return res.status(400).json({ error: msg });
    }
    next();
  });
}

async function extractText(file) {
  if (/\.pdf$/i.test(file.originalname)) {
    const parsed = await pdfParse(file.buffer);
    return (parsed.text || "")
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n");
  }
  return file.buffer.toString("utf-8");
}

router.use(auth);

// List my uploaded notes
router.get("/", async (req, res) => {
  try {
    const notes = await Note.find({ user: req.userId }).sort({ createdAt: -1 });
    res.json(notes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load notes" });
  }
});

// Upload a .txt, .md, or .pdf file: extract text, chunk it, embed it, store it
router.post("/", uploadFile, async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ error: "No file uploaded" });
  if (!/\.(txt|md|pdf)$/i.test(file.originalname)) {
    return res.status(400).json({ error: "Only .txt, .md, and .pdf files are supported" });
  }

  let text;
  try {
    text = await extractText(file);
  } catch (err) {
    console.error("Text extraction error:", err.message);
    return res.status(400).json({ error: "Could not read text from that file" });
  }
  if (!text.trim()) {
    const msg = /\.pdf$/i.test(file.originalname)
      ? "No selectable text found in PDF (scanned PDFs are not supported yet)"
      : "File is empty";
    return res.status(400).json({ error: msg });
  }

  const pieces = chunkText(text);
  if (pieces.length > 200) {
    return res.status(400).json({ error: "File too long (max 200 chunks)" });
  }

  let note;
  try {
    const vectors = await embedInBatches(pieces.map((p) => p.text));
    note = await Note.create({
      user: req.userId,
      name: file.originalname,
      chunkCount: pieces.length,
    });
    await Chunk.insertMany(
      pieces.map((p, i) => ({
        user: req.userId,
        note: note._id,
        source: file.originalname,
        start: p.start,
        text: p.text,
        vector: vectors[i],
      }))
    );
    res.status(201).json(note);
  } catch (err) {
    console.error(err);
    if (note) {
      await Note.findByIdAndDelete(note._id);
      await Chunk.deleteMany({ note: note._id });
    }
    res
      .status(500)
      .json({ error: "Could not index the file. Is Ollama running?" });
  }
});

// Delete a note and all its chunks
router.delete("/:id", async (req, res) => {
  try {
    const note = await Note.findOneAndDelete({
      _id: req.params.id,
      user: req.userId,
    });
    if (note) await Chunk.deleteMany({ note: note._id });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not delete note" });
  }
});

// Search my notes (for testing retrieval)
router.post("/search", async (req, res) => {
  const { query } = req.body;
  if (!query || !query.trim()) {
    return res.status(400).json({ error: "query is required" });
  }
  try {
    const [qvec] = await embed([query.trim()]);
    const chunks = await Chunk.find({ user: req.userId }).lean();
    const scored = chunks
      .map((c) => ({
        score: cosine(qvec, c.vector),
        source: c.source,
        start: c.start,
        text: c.text,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    res.json(scored);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Search failed. Is Ollama running?" });
  }
});

module.exports = router;