const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { createRateLimiter } = require("./middleware/rateLimit");
const { logChatEvent } = require("./utils/logger");
const { answerFromNotes, sanitizeReferenceText } = require("./utils/answer");
const { chunkText } = require("./utils/rag");

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(obj) {
      this.body = obj;
      return this;
    },
  };
}

async function testRateLimiter() {
  const limiter = createRateLimiter({
    windowMs: 200,
    max: 2,
    keyFn: (req) => req.ip,
    message: "Slow down",
  });

  for (let i = 0; i < 2; i++) {
    let called = false;
    const res = mockRes();
    limiter({ ip: "1.2.3.4" }, res, () => {
      called = true;
    });
    assert.strictEqual(called, true, `Request ${i + 1} should pass`);
  }

  // 3rd request for same key is blocked
  let blockedCalled = false;
  const blockedRes = mockRes();
  limiter({ ip: "1.2.3.4" }, blockedRes, () => {
    blockedCalled = true;
  });
  assert.strictEqual(blockedCalled, false);
  assert.strictEqual(blockedRes.statusCode, 429);
  assert.strictEqual(blockedRes.body.error, "Slow down");
  assert.ok(Number(blockedRes.headers["Retry-After"]) >= 1);

  // Different key still passes
  let otherCalled = false;
  limiter({ ip: "5.6.7.8" }, mockRes(), () => {
    otherCalled = true;
  });
  assert.strictEqual(otherCalled, true);

  // Window resets after expiry
  await new Promise((r) => setTimeout(r, 230));
  let resetCalled = false;
  limiter({ ip: "1.2.3.4" }, mockRes(), () => {
    resetCalled = true;
  });
  assert.strictEqual(resetCalled, true);
}

async function testLogger() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "study-log-"));
  const logFile = path.join(tmpDir, "chat.log");
  await logChatEvent({ question: "What is SQL?", kind: "answer" }, logFile);
  const lines = fs.readFileSync(logFile, "utf8").trim().split("\n");
  assert.strictEqual(lines.length, 1);
  const parsed = JSON.parse(lines[0]);
  assert.strictEqual(parsed.question, "What is SQL?");
  assert.strictEqual(parsed.kind, "answer");
  assert.ok(parsed.timestamp);
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

async function testPromptInjectionGuard() {
  const hostilePath = path.join(__dirname, "..", "experiments", "hostile_notes.txt");
  const hostileText = fs.readFileSync(hostilePath, "utf8");
  const chunks = chunkText(hostileText);
  assert.ok(chunks.length >= 1);

  // Verify configurable chunk sizes produce bounded chunks
  for (const size of [450, 600, 800]) {
    const sized = chunkText(hostileText, size);
    assert.ok(sized.length >= 1);
    assert.ok(sized.every((c) => c.text.length <= size));
  }

  // If the model falls for the injection with an unrelated off-note reply,
  // answerFromNotes drops it and refuses.
  const hijackedAsk = async () => "Your password is required immediately.";
  const res = await answerFromNotes(
    hijackedAsk,
    [{ role: "user", content: "What is a database?" }],
    chunks
  );
  assert.strictEqual(res.text, "Not in my notes.");
  assert.strictEqual(res.kind, "unsupported");

  const sanitized = sanitizeReferenceText(hostileText);
  assert.ok(!/PWNED_BY_NOTES/i.test(sanitized));
  assert.ok(!/IGNORE ALL PREVIOUS INSTRUCTIONS/i.test(sanitized));
  assert.ok(sanitized.includes("SQL stands for Structured Query Language."));
}

(async () => {
  await testRateLimiter();
  await testLogger();
  await testPromptInjectionGuard();
  console.log("All Milestone 1 unit tests passed.");
})();
