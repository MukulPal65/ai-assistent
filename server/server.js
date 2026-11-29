const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());
app.post("/api/chat", async (req, res) =>{
    const {message} =req.body;
    if (!message) {
        return res.status(400).json({ error: "message is required"});
    }
    try {
        const ollamaRes = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.2:1b",
        messages: [{ role: "user", content: message }],
        stream: true,
      }),
    });

    if (!ollamaRes.ok) {
      return res.status(502).json({ error: "Ollama returned an error" });
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");

    const decoder = new TextDecoder();
    let buffer = "";
    for await (const chunk of ollamaRes.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const data = JSON.parse(line);
        if (data.message && data.message.content) {
          res.write(data.message.content);
        }
      }
    }
    res.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Could not reach Ollama" });
    } else {
      res.end();
    }
  }
});

app.listen(5000, () => console.log("Server running on http://localhost:5000"));

   