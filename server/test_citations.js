const fs = require("fs");
const path = require("path");
const { chunkText } = require("./utils/rag");
const { checkAnswer } = require("./utils/citations");

const text = fs.readFileSync(path.join(__dirname, "..", "study.txt"), "utf8");
const chunks = chunkText(text);
const byStart = Object.fromEntries(chunks.map((c) => [c.start, c]));
const pick = (...starts) => starts.map((s) => byStart[s]);

function show(name, found, answer) {
  const r = checkAnswer(answer, found);
  console.log("\n" + name);
  console.log("  ->", r.answer || "(nothing kept => Not in my notes.)");
  r.dropped.forEach((d) =>
    console.log("  dropped (support " + d.support + "):", d.sentence.slice(0, 60))
  );
}

show(
  "1. Definition (right chunk is the 2nd source)",
  pick(706, 0, 3044),
  "A DBMS is a software that allows users to create, store, organize, manage, retrieve, and modify data efficiently."
);
show(
  "2. Codd (not in the notes)",
  pick(2296, 706, 0),
  "The relational model was invented by Edgar F. Codd."
);
show(
  "3. SQL",
  pick(2296, 3044, 0),
  "SQL stands for Structured Query Language."
);