const assert = require("assert");
const fs = require("fs");
const path = require("path");

const { chunkText } = require("./utils/rag");
const { checkAnswer, hasPolarityConflict } = require("./utils/citations");
const { checkRelevance, answerFromNotes } = require("./utils/answer");
const { extractWeakTopicFromChat, matchMemoryItems } = require("./utils/memory");

function testRelevanceAcrossStudyNotes() {
  const text = fs.readFileSync(path.join(__dirname, "..", "study.txt"), "utf8");
  const chunks = chunkText(text);

  // Valid question + answer pairs from eval_results_v5 and eval_results_v5_unseen
  const validCases = [
    ["What is a DBMS?", "A DBMS is a software that allows users to create, store, organize, manage, retrieve, and modify data efficiently."],
    ["Give examples of DBMS software.", "A DBMS software includes MySQL, Oracle Database, PostgreSQL, Microsoft SQL Server, and MongoDB."],
    ["What are the components of a DBMS?", "A DBMS consists of several important components, including hardware, software, and data."],
    ["What is data redundancy?", "Data redundancy occurs when the same information is stored in multiple locations."],
    ["Which database models are there?", "There are four main database models: hierarchical, network, relational, and object-oriented."],
    ["What does SQL stand for?", "SQL stands for Structured Query Language."],
    ["What are the categories of SQL commands?", "The categories of SQL commands are Data Definition Language, Data Manipulation Language, Data Control Language, and Transaction Control Language."],
    ["Where is a DBMS used?", "A DBMS is used in various applications such as banking systems, educational institutions, and hospitals."],
    ["What is a database?", "A database is an organized collection of related data."],
    ["What is the main objective of a DBMS?", "The main objective of a DBMS is to make data management easier, faster, more secure, and more reliable."],
    ["How does a DBMS provide data security?", "Database administrators can assign different permissions to users so that only authorized individuals can access or modify particular information."],
    ["What happens if the system fails?", "If a system failure occurs, the database can be restored using backup copies and recovery mechanisms."],
    ["What is concurrent access?", "It supports concurrent access, allowing multiple users to work with the same database at the same time."],
    ["What is the hierarchical model?", "The hierarchical model organizes data in a tree-like structure."],
    ["Why is the relational model widely used?", "The relational model is widely used because it provides a simple and structured way to manage information."],
    ["What is data integrity?", "Data integrity ensures that stored information remains accurate and valid."],
  ];

  for (const [q, a] of validCases) {
    assert.strictEqual(
      checkRelevance(q, a, chunks),
      true,
      `Expected valid Q/A to pass relevance: ${q}`
    );
  }

  // Known off-topic failures from SRS Section 8
  const irrelevantCases = [
    ["Who invented the relational model?", "It is widely used because it provides a simple and structured way to manage information."],
    ["What is SQL injection?", "SQL stands for Structured Query Language. It is used to communicate with relational databases."],
    ["What is a database index?", "It is a data structure that is used to speed up data retrieval and manipulation."],
  ];

  for (const [q, a] of irrelevantCases) {
    assert.strictEqual(
      checkRelevance(q, a, chunks),
      false,
      `Expected off-topic Q/A to fail relevance: ${q}`
    );
  }
}

async function testMeaningReversalDetection() {
  const chunks = [
    {
      source: "study.txt",
      start: 0,
      text: "One major advantage of a DBMS is the reduction of data redundancy. Only authorized individuals can access the database.",
    },
  ];

  // Exact bug from PROGRESS.md: "reduction of" dropped -> reverses meaning
  assert.strictEqual(
    hasPolarityConflict("Data redundancy is a major advantage.", chunks[0].text),
    true
  );

  // Negation flip
  assert.strictEqual(
    hasPolarityConflict("Authorized individuals cannot access the database.", chunks[0].text),
    true
  );

  // Valid paraphrase
  assert.strictEqual(
    hasPolarityConflict("Only authorized individuals can access the database.", chunks[0].text),
    false
  );

  const checked = checkAnswer("Data redundancy is a major advantage.", chunks);
  assert.strictEqual(checked.kept.length, 0);
  assert.strictEqual(checked.dropped[0].reason, "contradiction");

  const res = await answerFromNotes(
    async () => "Data redundancy is a major advantage.",
    [{ role: "user", content: "What is an advantage of DBMS?" }],
    chunks,
    "What is an advantage of DBMS?"
  );
  assert.strictEqual(res.text, "Not in my notes.");
}

function testMemoryHelpers() {
  assert.strictEqual(
    extractWeakTopicFromChat("I struggle with SQL joins and subqueries."),
    "SQL joins and subqueries"
  );
  assert.strictEqual(
    extractWeakTopicFromChat("I'm weak in deadlocks"),
    "deadlocks"
  );
  assert.strictEqual(extractWeakTopicFromChat("What is a DBMS?"), null);

  const items = [
    { topic: "SQL joins", note: "Quiz score: 1/4" },
    { topic: "notes_os.pdf", note: "Quiz score: 2/4" },
  ];
  const matchedSql = matchMemoryItems(items, "How do SQL joins work?");
  assert.strictEqual(matchedSql.length, 1);
  assert.strictEqual(matchedSql[0].topic, "SQL joins");

  const matchedPlan = matchMemoryItems(items, "What are my weak topics?");
  assert.strictEqual(matchedPlan.length, 2);
}

(async () => {
  testRelevanceAcrossStudyNotes();
  await testMeaningReversalDetection();
  testMemoryHelpers();
  console.log("All Milestone 3 unit tests passed.");
})();
