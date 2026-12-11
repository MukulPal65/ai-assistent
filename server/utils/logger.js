const fs = require("fs");
const path = require("path");

const DEFAULT_LOG_FILE = path.join(__dirname, "..", "logs", "chat.log");

async function logChatEvent(entry, logFile = DEFAULT_LOG_FILE) {
  try {
    await fs.promises.mkdir(path.dirname(logFile), { recursive: true });
    const record = {
      timestamp: new Date().toISOString(),
      ...entry,
    };
    await fs.promises.appendFile(logFile, JSON.stringify(record) + "\n", "utf8");
  } catch (err) {
    console.error("Failed to write chat log:", err.message);
  }
}

module.exports = { logChatEvent, DEFAULT_LOG_FILE };
