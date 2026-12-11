const assert = require("assert");
const pdfParse = require("pdf-parse/lib/pdf-parse");

const {
  pickStudyChunks,
  parseQuizItem,
  parseFlashcardItem,
  generateQuiz,
  generateFlashcards,
} = require("./utils/learn");

function buildMinimalPdf(text) {
  const escaped = text.replace(/([()\\])/g, "\\$1");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET\n`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

async function testPdfParse() {
  const buf = buildMinimalPdf("DBMS manages structured data efficiently.");
  const data = await pdfParse(buf);
  assert.ok(
    data.text.includes("DBMS manages structured data efficiently"),
    `Unexpected PDF text: ${data.text}`
  );
}

async function testLearnParsers() {
  const chunk = {
    source: "study.txt",
    start: 100,
    text: "SQL stands for Structured Query Language. It is used to communicate with relational databases.",
  };

  const validLineQuiz = [
    "QUESTION: What does SQL stand for?",
    "A) Simple Query Loop",
    "B) Structured Query Language",
    "C) System Queue List",
    "D) Standard Question Logic",
    "ANSWER: B",
  ].join("\n");

  const parsedQ = parseQuizItem(validLineQuiz, chunk);
  assert.ok(parsedQ);
  assert.strictEqual(parsedQ.answerIndex, 1);
  assert.strictEqual(parsedQ.answerText, "Structured Query Language");
  assert.strictEqual(parsedQ.source.source, "study.txt");

  // Reject hallucinated answer not supported by the chunk
  const hallucinatedQuiz = [
    "QUESTION: Who invented gravity?",
    "A) Isaac Newton",
    "B) Albert Einstein",
    "C) Galileo Galilei",
    "D) Nikola Tesla",
    "ANSWER: A",
  ].join("\n");
  assert.strictEqual(parseQuizItem(hallucinatedQuiz, chunk), null);

  const validCard = "FRONT: What is SQL used for?\nBACK: SQL is used to communicate with relational databases.";
  const parsedCard = parseFlashcardItem(validCard, chunk);
  assert.ok(parsedCard);
  assert.strictEqual(parsedCard.front, "What is SQL used for?");
  assert.strictEqual(parsedCard.source.start, 100);
}

async function testLearnGenerationWithRetry() {
  const chunks = [
    {
      source: "study.txt",
      start: 0,
      text: "A DBMS is software that allows users to create, store, organize, manage, retrieve, and modify data efficiently.",
    },
    {
      source: "study.txt",
      start: 500,
      text: "The relational model stores data in tables consisting of rows and columns.",
    },
  ];
  assert.strictEqual(pickStudyChunks(chunks, 1).length, 1);

  let calls = 0;
  const mockAsk = async () => {
    calls += 1;
    if (calls === 1) return "Malformed reply without labels";
    return [
      "QUESTION: How does the relational model store data?",
      "A) In trees",
      "B) In tables with rows and columns",
      "C) In plain logs",
      "D) In audio streams",
      "ANSWER: B",
    ].join("\n");
  };

  const quiz = await generateQuiz(mockAsk, [chunks[1]], 1);
  assert.strictEqual(quiz.length, 1);
  assert.strictEqual(calls, 2);
  assert.strictEqual(quiz[0].answerIndex, 1);

  const cardAsk = async () =>
    "FRONT: What is a DBMS?\nBACK: Software that allows users to create, store, organize, manage, retrieve, and modify data efficiently.";
  const cards = await generateFlashcards(cardAsk, [chunks[0]], 1);
  assert.strictEqual(cards.length, 1);
  assert.strictEqual(cards[0].id, 1);
}

(async () => {
  await testPdfParse();
  await testLearnParsers();
  await testLearnGenerationWithRetry();
  console.log("All Milestone 2 unit tests passed.");
})();
