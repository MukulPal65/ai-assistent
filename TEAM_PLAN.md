# Team Plan (updated December 13, 2026)

Companion to `PROGRESS.md` and the SRS. The second team member joins on **December 17, 2026**.

- **A = website owner** (current member): `client/` and `server/`
- **B = partner**: evaluation, question sets, testing with students, and learning the AI side through `experiments/`

Roles swap every one to two months so both of us understand the whole system.

## Where the project stands (read this first)

**Measured on real runs:** with chunk size 450, the last evaluation (`eval_results_v7_450.csv` and `eval_results_v7_450_unseen.csv`, 24 questions on the DBMS notes) gave 14 of 16 answerable questions answered correctly (2 more partly), no wrongly refused questions, and 8 of 8 unanswerable questions refused. **These numbers are optimistic**: some checks in the code were written after seeing these same questions, so a fresh question set is needed before anyone trusts them.

**Built in code, but never tested live (with Ollama and the database):** Learn mode (quizzes and flashcards), weak-topic memory, PDF upload, rate limiting, account deletion, chat logging, stop and regenerate. Treat each as "might be broken" until someone checks it.

**Known weak spots:** list answers can be incomplete (for example components: 3 of 5), a sentence can mix two facts, and answers sometimes include irrelevant but true sentences.

## Rules that keep us from colliding

1. **File ownership.** A edits `client/src`, `server/routes`, `server/models`, `server/middleware`. B edits `experiments/` and the question and result files. `server/utils/` is shared: say so in the commit message and let the other person read the change.
2. **Prompts and checks are tested in `experiments/` first.** Only a change that beats the current version on the question sets moves into `server/utils/`.
3. **Branches.** Work on a branch (`eval/...`, `fix/...`), merge after the other person has looked at it. Pushing straight to the main branch only for tiny fixes.
4. **Secrets.** `server/.env`, `server/register.json` and the test JSON files never go into Git. Run `git status` before every `git add .`. Share `.env` values privately, never in chat, an issue or a commit.
5. **Weekly sync** (30 minutes): what changed, what the last evaluation says, what is blocked.
6. **Write results down.** Every evaluation run is renamed (`eval_results_v8.csv`, and so on) and added to `experiments/RESULTS.md`. Never overwrite an old result.

## B's setup (December 17 and 18)

Done when `node server.js` prints `MongoDB connected`, the website opens, and one evaluation run finishes.

- [ ] Get added as a collaborator on GitHub and `git clone` the repository
- [ ] `npm install` inside `server/` and inside `client/`
- [ ] Create `server/.env` from `server/.env.example` (A sends the real values privately)
- [ ] Install Ollama, then `ollama pull llama3.2:1b` and `ollama pull nomic-embed-text`
- [ ] Python: `python -m venv .venv`, then `.venv\Scripts\python.exe -m pip install requests`
- [ ] Add the laptop's IP address in MongoDB Atlas (Network Access)
- [ ] Register a test account on the website and create `server/register.json` with its email and password (stays out of Git)
- [ ] Upload `study.txt`, then run `experiments/eval_run.py` and rename the CSV

Tip for the first days: close the browser and other heavy programs before running Ollama. On an 8 GB laptop the model fails to load when memory is nearly full.

## B's tasks (December 19 and after)

Each task has a file to hand in, so progress is visible.

### B1. Fresh questions from real notes (no coding)

Write questions **before** looking at the system's answers.

- 12 questions about notes from a subject you really study: 8 answerable, 4 not in the notes (but related to the topic, for example a definition that is simply missing)
- For each answerable question, write the correct answer in your own words and where it is in the notes
- Format: see `experiments/questions_25.json` (`q`, `in_notes`, `expected_answer`)
- Goal: 50 questions by January 4, 100 by the end of January, two subjects at least

**Hand in:** `experiments/questions_<subject>.json` and the notes file used.

### B2. Check the features that have never been tested (no coding)

Open the website and go through each item. Write every problem in `BUGS.md`: what you did, what you expected, what happened.

- [ ] Register, log in, log out, log in again
- [ ] Upload a `.txt` note and a PDF note; delete a note
- [ ] Ask a question in notes mode: is there an answer, are the sources shown, do they look right?
- [ ] Ask something that is not in the notes: does it say "Not in my notes."?
- [ ] Stop button while a reply is being written; regenerate button
- [ ] Learn mode: create a quiz and flashcards from a note; are the questions answerable from the note? Are the answers right?
- [ ] Memory: does it record weak topics? Can you edit, delete and switch it off?
- [ ] Delete the account: does everything of that user disappear?
- [ ] Open the chat in a second browser with a second account: can you see the first user's data? (You should not.)

**Hand in:** `BUGS.md` with at least the result of each item above.

### B3. Grade evaluation runs

Run the evaluation scripts, open the CSV, and fill `answer_correct` (yes, partly, no) and `citation_ok` (does the cited passage really contain the sentence?). Summarize in `experiments/RESULTS.md`: one table row per run.

**Hand in:** a CSV and a row in `RESULTS.md` for every run.

### B4. Quiz quality

Run `experiments/learn_eval.py` (or generate quizzes in the website) and grade at least 20 generated questions by hand: is it answerable from the notes, is the answer right, is the shown source right?

**Hand in:** a short table in `RESULTS.md`.

### B5. Test with real students (from mid-January)

- 5 students, 15 minutes each, with their own notes
- Ask them to use it for a real question, then rate "clear" and "trustworthy" from 1 to 5, and write what confused them
- Check with each student that they are allowed to share the notes they upload

**Hand in:** `experiments/STUDENT_TESTS.md`.

### B6. Learn the AI side while you work (about 1 hour a day)

Run and read these in order, and write three sentences about each in your own words: `tokenizer.py`, `bpe.py`, `bigram.py`, `embed_search.py`, `rag_index.py`, `rag_answer.py`, then `server/utils/citations.js` and `server/utils/answer.js`.

## A's tasks (website owner)

**Before December 17 (this week)**

- [ ] Set the default chunk size to 450 in `server/utils/rag.js`, so nobody has to remember an environment setting. Re-upload notes after changing it (chunks are made at upload time)
- [ ] Add `server/.env.example` with the variable names and no real values (see below)
- [ ] Remove `eval_results.csv` and `eval_results_new.csv` from Git (they are copies of older runs) and check `git status` shows no secrets
- [ ] Quick live check of the same items as B2, so B finds new problems and not obvious ones
- [ ] Update `PROGRESS.md` and the SRS to match the code (status and results)

**Then**

- [ ] Fix the bugs that B2 finds, most serious first
- [ ] Make list answers complete (components, models) and stop irrelevant sentences from appearing
- [ ] Review each `experiments/` change B wants to move into `server/utils/`
- [ ] Decide hosting for student testing (the laptop cannot serve real students)

## `server/.env.example`

```
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@YOUR-CLUSTER.mongodb.net/
JWT_SECRET=a-long-random-text
CHUNK_MAX_LEN=450
```

Real values go only in `server/.env`, which is never committed.

## Decisions to make together in the first week

1. Target student level and region. This affects the wording everywhere.
2. Final chunk size and similarity threshold, after the fresh question sets are run.
3. Product name.
4. Where the system will be hosted for student testing.
5. Whether password reset is worth building without a paid email service.

## What we are deliberately not doing yet

- No new features until the existing ones are checked live and the fresh evaluation is done. The measurements say the small model and the checks around it are the limit, not missing features.
- No role change in the middle of a task; swap at the end of a milestone.
