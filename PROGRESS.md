# Project Progress: Trustworthy AI Study Assistant

Last updated: December 10, 2026 (Day 9 — Milestones 1, 2 & 3)

## What we are building

A web-based AI study assistant for students. Unlike a general chatbot, it answers from the student's **own uploaded notes**, shows **which part of the notes** each answer came from, and says "Not in my notes" instead of guessing.

Planned features: cited answers, honest refusals, Learn mode (quizzes and flashcards), and memory the student can view, edit and delete.

## Decisions made

- **Audience:** students (exact level and region still undecided)
- **Stack:** MERN website (React, Express, MongoDB Atlas) plus a local open-source model through Ollama
- **Chat model:** `llama3.2:1b` (small, because the development laptop has 8 GB RAM)
- **Embedding model:** `nomic-embed-text`
- **AI experiments:** Python scripts in `experiments/`, run with the project's virtual environment
- **Heavier experiments (PyTorch):** Google Colab, not the laptop
- **Secrets:** never committed. They live in `server/.env`, which is ignored by Git
- **Chunking:** by paragraph (max 800 characters), with headings attached to the paragraph that follows them

## What is done

| Area | Status |
|---|---|
| Chat page with streaming replies from the local model | Done |
| Conversations saved in MongoDB Atlas, with a chat list (open, delete) | Done |
| Accounts: register, login, JWT tokens, each user sees only their own chats | Done |
| Tokenizer, BPE, bigram model, attention (experiments) | Done |
| Embeddings, chunking and RAG in Python (`rag_index.py`, `rag_answer.py`) | Done |
| Notes upload (.txt, .md) with chunking, embeddings and search on the server | Done |
| Chat answers from the user's notes, with sources shown under each answer | Done |
| "Not in my notes" refusal below a similarity threshold (`MIN_SCORE = 0.5`) | Done |
| Guard against empty replies such as "[1] [2] [3]" (one retry, then a plain message) | Done |
| Evaluation script (`experiments/eval_run.py`, `eval_run2.py`) and v1–v5 runs | Done |
| Server-side citation checker (`server/utils/citations.js`) | Done |
| Rate limiting on auth and chat (`server/middleware/rateLimit.js`) | Done |
| Account and all user-data deletion (`DELETE /api/auth/account`) | Done |
| Stop and Regenerate controls in chat UI (`client/src/App.jsx`) | Done |
| Warning text under notes answers (`NFR-9`) | Done |
| Persistent JSONL chat logging (`server/utils/logger.js`, ignored by Git) | Done |
| Chunk-size × threshold sweep script (`experiments/sweep.py`) | Done |
| Hostile `.txt` prompt-injection fixture + runner (`experiments/hostile_notes.txt`) | Done |
| Multi-subject 25-question starter set (`experiments/notes_os.txt`, `questions_25.json`) | Done |
| PDF upload and text extraction (`server/routes/notes.js`, `pdf-parse`) | Done |
| Answer / Learn mode switch (`client/src/App.jsx`) | Done |
| Learn mode quizzes, flashcards, and per-topic saved results (`/api/learn/*`, `QuizResult`) | Done |
| Learn mode generation eval script (`experiments/learn_eval.py`) | Done |
| Relevance check (`checkRelevance` in `server/utils/answer.js`, FR-27) | Done |
| Meaning-reversal / contradiction check (`hasPolarityConflict` in `server/utils/citations.js`, FR-28) | Done |
| Weak-topic memory from quizzes & chat, full view/edit/delete/toggle & influence badge (`/api/memory`, FR-33–FR-35) | Done |

## Evaluation results (DBMS study notes, 8 answerable and 4 unanswerable questions)

Graded by hand, one run per version. The small model gives different answers on different runs, so treat these as signals, not final numbers. Question 3 is excluded until its full answer is checked.

| Measure | v1 | v2 | v3 | v4 |
|---|---|---|---|---|
| Right chunk in the top 3 (of 8) | 6 | 8 | 8 | 8 |
| Answer gives the right part of the answer (of 8) | 3 | 3 | 3 | 5 |
| Cited passage really supports its sentence (of 8) | 1 | 2 | 2 | 3 |
| Empty or junk answers on answerable questions | 1 | 3 | 1 | 0 |
| Unanswerable questions correctly refused (of 4) | 3 | 3 | 3 | 3 |

What changed between versions:

- **v1:** fixed 500-character chunks that overlap
- **v2:** paragraph-based chunking (retrieval improved from 6 to 8 of 8)
- **v3:** the server reads the whole reply first and retries once if it is empty
- **v4:** cleaner retry instruction and cleanup of copied source headers and stray markers

Findings:

- Retrieval is no longer the main problem. The small model is.
- The model treats `[1] [2] [3]` as slots to fill, so it often writes one sentence per source, even when a source is unrelated, and puts the wrong number on a sentence.
- "Who invented the relational model?" was answered from the model's own memory in every run, with a made-up citation. A similarity threshold cannot fix this: its score (0.697) sits inside the range of the answerable questions (0.629 to 0.851).
- Some answers contradict the notes (for example, "redundancy is a major advantage").

## What is NOT done yet

- Live runs against Ollama + MongoDB Atlas (`sweep.py`, `test_prompt_injection.py`, `learn_eval.py`, and Milestone 3 v6 evaluation)
- Completing the 100-question evaluation set (25 starter questions created) and student testing (`NFR-6`)
- Password reset by email (`FR-6`, if a free email provider is chosen)
- Deployment

## Project layout

```
ai-assistant/
  client/        React app (Vite)
  server/        Express API, models, routes, middleware, utils
    .env         NOT in Git (database address and secret key)
    utils/rag.js       chunking, embeddings, cosine similarity
    utils/answer.js    checks and cleans the model's reply
  experiments/   Python scripts: tokenizer, bpe, bigram, attention,
                 embed_search, rag_index, rag_answer, eval_run
                 and the saved results eval_results_v1..v4.csv
  study.txt      sample notes (DBMS) used to test RAG
```

## How to run

1. Start **Ollama** (from the Start menu).
2. Server: `cd server`, then `node server.js`. Expected: `MongoDB connected`.
3. Website: `cd client`, then `npm run dev` (use `npm run dev -- --bypass-lock` if Vite complains about a lock).
4. Evaluation: from the project folder, `.venv\Scripts\python.exe experiments\eval_run.py`. Rename `eval_results.csv` afterwards so the next run does not overwrite it.

## Setup for a new teammate

1. Get added as a collaborator on the GitHub repository, then `git clone` it.
2. Run `npm install` inside `server` and inside `client`.
3. Create `server/.env` with `MONGODB_URI` and `JWT_SECRET`. Get the values privately from the project owner. Never paste them in chat or commit them.
4. Install Ollama, then run `ollama pull llama3.2:1b` and `ollama pull nomic-embed-text`.
5. Python: create a virtual environment (`python -m venv .venv`), activate it, and run `pip install requests`.
6. Create a test account and a `server/register.json` file with its email and password (ignored by Git) so the evaluation script can log in.
7. Before every work session, run `git pull`.

## Known issues

- **Ollama out-of-memory errors** on 8 GB RAM when a browser, VS Code and the models are open together. Close Chrome, Edge and VS Code before running the evaluation. Settings that help: `num_ctx: 2048` in chat requests and `keep_alive: 0` in embedding requests.
- Notes mode no longer streams: the server waits for the full reply so it can check it. Normal chat still streams.
- The cleanup step can remove a legitimate second citation such as the `[3]` in `[2] [3]`.
- Very short real answers (under 15 letters) trigger one retry.
- `localhost` sometimes refuses connections on the development laptop. `127.0.0.1` is the fallback.

## Security notes

- A database password was shared in a chat during setup. Check that it has been changed in Atlas and in `server/.env`.
- `.env`, `register.json` and the other test JSON files must stay out of Git. Check `git status` before every `git add .`.
- There is no rate limiting yet.
- Only `.txt` and `.md` uploads are accepted, up to 1 MB and 200 chunks.

## Next steps (suggested order)

1. **Citation checker (Day 8).** Ask the model for a plain answer with no `[n]` markers. The server then matches each sentence against the retrieved chunks, adds the correct `[n]`, and drops sentences that no chunk supports. If nothing is left, answer "Not in my notes." Limitation: a word-overlap check cannot catch a sentence that reverses the meaning of the notes.
2. Re-run the evaluation (v5), ideally three times per question.
3. PDF upload.
4. Quizzes and flashcards from the same retrieved chunks.
5. Build a 100-question evaluation set from real course notes.
6. Later: transcripts (.srt, .vtt) with time-based citations, then speech-to-text.

## Suggested split from December 17

- **Owner of the website:** `client/` and `server/` (accounts, upload, chat page)
- **Partner:** `experiments/`, the evaluation question set, and testing with real students

Swap roles every month or two, so both of you understand the whole system.
