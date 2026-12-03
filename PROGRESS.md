# Project Progress: Trustworthy AI Study Assistant

Last updated: December 4, 2026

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

## What is done

| Area | Status |
|---|---|
| Chat page with streaming replies from the local model | Done |
| Conversations saved in MongoDB Atlas, with a chat list (open, delete) | Done |
| Accounts: register, login, JWT tokens, each user sees only their own chats | Done |
| Tokenizer experiment (character level) and BPE merges | Done |
| Bigram language model with loss | Done |
| Attention from scratch in plain Python (PyTorch version in Colab) | Done |
| Embeddings and semantic search over text | Done |
| Chunking and an index saved as JSON (`rag_index.py`) | Done |
| RAG answers with sources, run on DBMS study notes (`rag_answer.py`) | Works, with memory limits |

## What is NOT done yet

- A written evaluation baseline (a table of questions, right or wrong answers, and whether citations were correct)
- RAG inside the website (upload notes in the page and chat with citations)
- Quizzes and flashcards (Learn mode)
- Student memory (weak topics)
- Deployment

## Project layout

```
ai-assistant/
  client/        React app (Vite)
  server/        Express API, models, routes, middleware
    .env         NOT in Git (database address and secret key)
  experiments/   Python scripts: tokenizer, bpe, bigram, attention,
                 embed_search, rag_index, rag_answer
  study.txt      sample notes used to test RAG
```

## How to run

1. Start **Ollama** (from the Start menu).
2. Server: `cd server`, then `node server.js`. Expected: `MongoDB connected`.
3. Website: `cd client`, then `npm run dev`. If Vite complains about a lock, use `npm run dev -- --bypass-lock`.
4. Python experiments: from the project folder, `.venv\Scripts\python.exe experiments\<file>.py`.

## Setup for a new teammate

1. Get added as a collaborator on the GitHub repository, then `git clone` it.
2. Run `npm install` inside `server` and inside `client`.
3. Create `server/.env` with `MONGODB_URI` and `JWT_SECRET`. Get the values privately from the project owner. Never paste them in chat or commit them.
4. Install Ollama, then run `ollama pull llama3.2:1b` and `ollama pull nomic-embed-text`.
5. Python: create a virtual environment (`python -m venv .venv`), activate it, and run `pip install requests`.
6. Before every work session, run `git pull`.

## Known issues

- **Ollama out-of-memory errors** on 8 GB RAM when the browser, servers and models are open together. Fixes that worked: closing other programs, `"options": {"num_ctx": 2048}` in the chat request, and `"keep_alive": 0` in the embedding request.
- Fixed-size chunks can start or end in the middle of a word.
- The 1B model sometimes ignores citation rules. Our code prints the sources itself, so the source list is trustworthy even when the model's wording is not.
- `localhost` sometimes refuses connections on the development laptop. `127.0.0.1` is the fallback.

## Security notes

- A database password was shared in a chat during setup and should be reset. Check that it has been rotated.
- `.env` and `register.json` must stay out of Git. Check `git status` before every `git add .`.
- There is no rate limiting yet.

## Next steps (suggested order)

1. Record a written baseline: 10 or more questions on the DBMS notes, with answer and citation correctness.
2. Add document upload and the RAG pipeline to the Express server, using MongoDB for chunks.
3. Show sources under each answer in the React page.
4. Build quizzes and flashcards from the same retrieved chunks.
5. Build a 100-question evaluation set from real course notes.

## Suggested split from December 17

- **Owner of the website:** `client/` and `server/` (accounts, upload, chat page)
- **Partner:** `experiments/`, the evaluation question set, and testing the notes with real students

Swap roles every month or two, so both of you understand the whole system.
