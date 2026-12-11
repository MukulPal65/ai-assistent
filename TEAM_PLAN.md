# Work Split and Plan — from December 17, 2026

Companion to `PROGRESS.md` and the SRS v0.2. The second team member joins on **December 17, 2026**.
Roles: **A = website owner** (current member, `client/` + `server/`), **B = partner** (`experiments/`, evaluation, student testing).
Roles swap every one to two months so both of us understand the whole system.

## Rules that keep us from colliding

1. **File ownership.** A edits `client/src`, `server/routes`, `server/models`, `server/middleware`. B edits `experiments/` and the question sets (`questions*.json`, `eval_results*.csv`). `server/utils/` is shared: whoever changes it says so in the commit message and the other reviews it.
2. **Prompts are tested in `experiments/` first.** B writes and measures a new prompt there; only after it beats the current one does A move it into `server/utils/answer.js`.
3. **Branches.** Work on a branch (`feat/...`, `fix/...`, `eval/...`), merge after the other person has looked at it. Direct pushes to the main branch only for tiny fixes.
4. **Secrets.** `server/.env`, `server/register.json` and the test JSON files stay out of Git. Check `git status` before every `git add .`. Never paste passwords or tokens in chat or commits.
5. **Weekly sync** (30 minutes): what shipped, what the last eval run says, what is blocked.

## B's onboarding week (Dec 17–21)

| Task | Done when |
|---|---|
| Read `PROGRESS.md` and the SRS | Can explain what the product does and the three main quality limits |
| Set up the repo: `npm install` in `server/` and `client/`, create `server/.env`, install Ollama + both models, create the Python venv | `node server.js` prints `MongoDB connected`; `npm run dev` opens the site |
| Create a test account and `server/register.json` | The eval script logs in |
| Run `experiments/eval_run.py` once and rename the CSV | A fresh `eval_results*.csv` exists |
| First small PR (good first task): NFR-9 warning text on the page — "Answers can be wrong; check the sources" | Merged |
| One walkthrough of a notes answer end to end (upload → chunk → embed → retrieve → check → cite) | Can point to the code file for each step |

## Milestone 1 — stabilize what exists (Dec 22 – Jan 4)

**A — website owner**

| Task | Requirement | Done when |
|---|---|---|
| Rate limiting on auth and chat | FR-7 | Repeated login/chat attempts are slowed with a clear message |
| Account deletion with all data (notes, chunks, conversations) | FR-5 | After deletion, nothing of that user can be found in the database |
| Stop and regenerate buttons for normal chat | FR-12 | Stop halts the stream; regenerate replaces the last reply |
| Warning text about wrong answers | NFR-9 | Visible under notes answers |
| Prompt-injection test with a hostile `.txt` | FR-36 | Documented result; fix the prompt if it fails |

**B — partner**

| Task | Requirement | Done when |
|---|---|---|
| Sweep chunk size (450 / 600 / 800) × threshold (0.4–0.6) with the eval script | Open question 2 | A short table in `experiments/` showing which setting wins on both question sets |
| Build the second question set: 12 new questions on the same notes, written before seeing the answers | SRS 8.1 | `questions2.json` extended or replaced, half answerable |
| Start the 100-question set from real course notes (target: 25 by Jan 4) | Risk "tuning to the same few questions" | File in `experiments/` with answers and answerable/unanswerable flags |
| Persistent logging of prompt, retrieved chunks and reply to a file | FR-41 | One run leaves a readable log; no secrets in it |

## Milestone 2 — Learn mode and PDF (Jan 5 – Jan 18)

**B first:** write the quiz and flashcard prompts in `experiments/`, generate from the DBMS notes, and grade at least 20 generated questions by hand (are they answerable from the notes? is the answer right?).
**A then:** `POST /api/learn/quiz` and `/api/learn/flashcards` plus the UI switch between Answer mode and Learn mode, and saving quiz results per topic.

| Task | Requirement | Owner |
|---|---|---|
| Mode switch Answer ⇄ Learn | FR-29 | A |
| Quizzes with answers and supporting source | FR-30 | B prompts, A code |
| Flashcards | FR-31 | B prompts, A code |
| Quiz results saved per topic | FR-32 | A |
| PDF upload (.txt/.md path already exists) | FR-19 | A (test extraction on real notes; watch the OOM limits) |
| Re-run the full evaluation as v6 after every prompt change | FR-38 | B |

## Milestone 3 — memory, relevance, real students (Jan 19 – Feb 1)

| Task | Requirement | Owner |
|---|---|---|
| Relevance check: is the answer about the question, not just present in the notes? | FR-27 | B designs the check in `experiments/`, A ships it |
| Weak-topic memory from quiz results, viewable/editable/deletable, switch off | FR-33, FR-34 | A |
| Show when memory influenced a reply | FR-35 | A |
| Detection of answers that reverse the meaning of the notes | FR-28 | B (research: start from the SRS reading list) |
| Second subject in the eval set + finish the 100 questions | SRS 8.5 | B |
| Student testing: at least 5 students, 4/5 usefulness | NFR-6 | B recruits and runs, A fixes what they break |
| Rate limiting already done here? no — password reset if we find a free email service | FR-6 | A (blocked until we decide the email question) |

## Decisions to make together in week one

1. Target student level and region (SRS open question 1) — affects wording everywhere.
2. Chunk size and threshold after B's sweep.
3. Product name.
4. Where the system will be hosted for student testing (the laptop cannot serve real students).
5. Whether password reset (FR-6) is worth building without a paid email service.

## What we deliberately are NOT doing

- No new features before milestone 1 is stable: the evaluation says the small model, not missing features, is the current limit.
- No role changes mid-milestone; swap only at milestone boundaries (about every two weeks at first, then monthly).
