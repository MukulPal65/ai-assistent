require("dotenv").config();
const mongoose = require("mongoose");
const express = require("express");
const cors = require("cors");
const Conversation = require("./models/Conversation");
const auth = require("./middleware/auth");

const app = express();
app.use(cors({ exposedHeaders: ["X-Conversation-Id"] }));
app.use(express.json());
app.use("/api/auth", require("./routes/auth"));

// List my conversations (newest first)
app.get("/api/conversations", auth, async (req, res) => {
  try {
    const list = await Conversation.find(
      { user: req.userId },
      "title updatedAt"
    ).sort({ updatedAt: -1 });
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load conversations" });
  }
});

// Get one of my conversations
app.get("/api/conversations/:id", auth, async (req, res) => {
  try {
    const convo = await Conversation.findOne({
      _id: req.params.id,
      user: req.userId,
    });
    if (!convo) return res.status(404).json({ error: "Not found" });
    res.json(convo);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load conversation" });
  }
});

// Delete one of my conversations
app.delete("/api/conversations/:id", auth, async (req, res) => {
  try {
    await Conversation.findOneAndDelete({
      _id: req.params.id,
      user: req.userId,
    });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not delete conversation" });
  }
});

// Chat: save my message, stream the model's reply, save the reply
app.post("/api/chat", auth, async (req, res) => {
  const { conversationId, message } = req.body;
  if (!message || !message.trim()) {
    return res.status(400).json({ error: "message is required" });
  }

  try {
    let convo;
    if (conversationId) {
      convo = await Conversation.findOne({
        _id: conversationId,
        user: req.userId,
      });
      if (!convo) {
        return res.status(404).json({ error: "Conversation not found" });
      }
    } else {
      convo = new Conversation({
        user: req.userId,
        title: message.trim().slice(0, 40),
      });
    }
    convo.messages.push({ role: "user", content: message.trim() });
    await convo.save();

    const history = convo.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const ollamaRes = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.2:1b",
        messages: history,
        stream: true,
      }),
    });

    if (!ollamaRes.ok) {
      const detail = await ollamaRes.text();
      console.error("Ollama error:", ollamaRes.status, detail);
      return res.status(502).json({ error: "Ollama returned an error" });
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("X-Conversation-Id", convo._id.toString());

    const decoder = new TextDecoder();
    let buffer = "";
    let reply = "";
    for await (const chunk of ollamaRes.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const data = JSON.parse(line);
        if (data.message && data.message.content) {
          reply += data.message.content;
          res.write(data.message.content);
        }
      }
    }

    if (reply) {
      convo.messages.push({ role: "assistant", content: reply });
      await convo.save();
    }
    res.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Could not complete the chat" });
    } else {
      res.end();
    }
  }
});

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(5000, () =>
      console.log("Server running on http://localhost:5000")
    );
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });