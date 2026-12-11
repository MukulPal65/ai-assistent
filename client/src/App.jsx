import { useEffect, useRef, useState } from "react";
import "./App.css";

const API = "http://localhost:5000";

function Login({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`${API}/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong");
        return;
      }
      onAuth(data.token, data.email);
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="loginWrap">
      <div className="loginBox">
        <h1>Study Assistant</h1>
        <h2>{mode === "login" ? "Log in" : "Create account"}</h2>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password"
          placeholder="Password (8+ characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        {error && <p className="error">{error}</p>}
        <button onClick={submit} disabled={busy}>
          {mode === "login" ? "Log in" : "Register"}
        </button>
        <p className="switch">
          {mode === "login" ? "No account yet? " : "Already registered? "}
          <span onClick={() => setMode(mode === "login" ? "register" : "login")}>
            {mode === "login" ? "Register" : "Log in"}
          </span>
        </p>
      </div>
    </div>
  );
}

function SourceList({ text, sources }) {
  if (!sources || sources.length === 0) return null;
  const cited = new Set(
    [...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]))
  );
  const used = sources.filter((s) => cited.has(s.n));
  const shown = used.length > 0 ? used : sources;
  const label =
    used.length > 0 ? "Sources" : "Retrieved, but not cited by the model";
  return (
    <div className="sources">
      <div className="sourcesLabel">{label}</div>
      {shown.map((s) => (
        <div key={s.n} className="source">
          [{s.n}] {s.source} @ {s.start} (score {s.score})
        </div>
      ))}
    </div>
  );
}

function LearnPanel({ api, notes }) {
  const [activity, setActivity] = useState("quiz");
  const [noteId, setNoteId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [topic, setTopic] = useState("");
  const [quizItems, setQuizItems] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(null);
  const [cards, setCards] = useState([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [byTopic, setByTopic] = useState([]);

  async function loadResults() {
    try {
      const res = await api("/api/learn/results");
      if (res.ok) {
        const data = await res.json();
        setByTopic(data.byTopic || []);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadResults();
  }, []);

  async function generate() {
    if (busy || notes.length === 0) return;
    setError("");
    setBusy(true);
    try {
      const endpoint =
        activity === "quiz" ? "/api/learn/quiz" : "/api/learn/flashcards";
      const res = await api(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId: noteId || undefined, count: 4 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate study material");
        return;
      }
      setTopic(data.topic || "All notes");
      if (activity === "quiz") {
        setQuizItems(data.items || []);
        setAnswers({});
        setSubmitted(false);
        setScore(null);
      } else {
        setCards(data.items || []);
        setCardIdx(0);
        setFlipped(false);
      }
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function submitQuiz() {
    if (quizItems.length === 0 || submitted) return;
    let right = 0;
    quizItems.forEach((q, idx) => {
      if (answers[idx] === q.answerIndex) right += 1;
    });
    setScore(right);
    setSubmitted(true);
    try {
      await api("/api/learn/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic || "All notes",
          score: right,
          total: quizItems.length,
        }),
      });
      loadResults();
    } catch {
      // keep local score visible even if saving fails
    }
  }

  const card = cards[cardIdx];

  return (
    <div className="learnPanel">
      <div className="learnControls">
        <select value={noteId} onChange={(e) => setNoteId(e.target.value)}>
          <option value="">All uploaded notes</option>
          {notes.map((n) => (
            <option key={n._id} value={n._id}>
              {n.name}
            </option>
          ))}
        </select>
        <div className="activityTabs">
          <button
            className={activity === "quiz" ? "active" : ""}
            onClick={() => setActivity("quiz")}
          >
            Quiz
          </button>
          <button
            className={activity === "flashcards" ? "active" : ""}
            onClick={() => setActivity("flashcards")}
          >
            Flashcards
          </button>
        </div>
        <button onClick={generate} disabled={busy || notes.length === 0}>
          {busy ? "Generating..." : `Generate ${activity}`}
        </button>
      </div>

      {notes.length === 0 && (
        <div className="learnEmpty">
          Upload a .txt, .md, or .pdf note first to generate quizzes and flashcards.
        </div>
      )}
      {error && <div className="learnError">{error}</div>}

      {activity === "quiz" && quizItems.length > 0 && (
        <div className="quizList">
          {quizItems.map((q, idx) => (
            <div key={q.id || idx} className="quizCard">
              <div className="quizQ">
                {idx + 1}. {q.question}
              </div>
              <div className="quizOpts">
                {q.options.map((opt, optIdx) => {
                  const chosen = answers[idx] === optIdx;
                  const isRight = submitted && optIdx === q.answerIndex;
                  const isWrong = submitted && chosen && optIdx !== q.answerIndex;
                  return (
                    <label
                      key={optIdx}
                      className={
                        "quizOpt" +
                        (isRight ? " right" : "") +
                        (isWrong ? " wrong" : "")
                      }
                    >
                      <input
                        type="radio"
                        name={`q-${idx}`}
                        checked={chosen}
                        disabled={submitted}
                        onChange={() =>
                          setAnswers((prev) => ({ ...prev, [idx]: optIdx }))
                        }
                      />
                      <span>
                        {"ABCD"[optIdx]}) {opt}
                      </span>
                    </label>
                  );
                })}
              </div>
              {submitted && q.source && (
                <div className="sources">
                  <div className="sourcesLabel">
                    Source: {q.source.source} @ {q.source.start}
                  </div>
                  <div>{q.source.excerpt}...</div>
                </div>
              )}
            </div>
          ))}
          <div className="quizFooter">
            {!submitted ? (
              <button onClick={submitQuiz}>Submit Quiz</button>
            ) : (
              <div className="quizScore">
                Score: {score} / {quizItems.length} ({topic})
              </div>
            )}
          </div>
          <div className="warningNote">
            Generated quizzes can be wrong; check the supporting source.
          </div>
        </div>
      )}

      {activity === "flashcards" && card && (
        <div className="flashcardArea">
          <div className="flashMeta">
            Card {cardIdx + 1} of {cards.length} ({topic})
          </div>
          <div
            className="flashcard"
            onClick={() => setFlipped((f) => !f)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && setFlipped((f) => !f)}
          >
            <div className="flashSide">{flipped ? "Answer" : "Prompt"}</div>
            <div className="flashText">{flipped ? card.back : card.front}</div>
            {flipped && card.source && (
              <div className="sources">
                <div className="sourcesLabel">
                  Source: {card.source.source} @ {card.source.start}
                </div>
                <div>{card.source.excerpt}...</div>
              </div>
            )}
          </div>
          <div className="flashNav">
            <button
              disabled={cardIdx === 0}
              onClick={() => {
                setCardIdx((i) => i - 1);
                setFlipped(false);
              }}
            >
              Previous
            </button>
            <button onClick={() => setFlipped((f) => !f)}>
              {flipped ? "Show prompt" : "Show answer"}
            </button>
            <button
              disabled={cardIdx >= cards.length - 1}
              onClick={() => {
                setCardIdx((i) => i + 1);
                setFlipped(false);
              }}
            >
              Next
            </button>
          </div>
          <div className="warningNote">
            Generated flashcards can be wrong; check the supporting source.
          </div>
        </div>
      )}

      {byTopic.length > 0 && (
        <div className="topicStats">
          <div className="sourcesLabel">Quiz progress by topic</div>
          <table>
            <thead>
              <tr>
                <th>Topic</th>
                <th>Attempts</th>
                <th>Last</th>
                <th>Best</th>
              </tr>
            </thead>
            <tbody>
              {byTopic.map((row) => (
                <tr key={row.topic}>
                  <td>{row.topic}</td>
                  <td>{row.attempts}</td>
                  <td>
                    {row.lastScore}/{row.lastTotal}
                  </td>
                  <td>{row.bestPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function MemoryPanel({ api }) {
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [items, setItems] = useState([]);
  const [topic, setTopic] = useState("");
  const [note, setNote] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editTopic, setEditTopic] = useState("");
  const [editNote, setEditNote] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    try {
      const res = await api("/api/memory");
      if (res.ok) {
        const data = await res.json();
        setMemoryEnabled(Boolean(data.memoryEnabled));
        setItems(data.items || []);
      }
    } catch {
      setError("Could not load memory");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function toggleEnabled(checked) {
    setMemoryEnabled(checked);
    await api("/api/memory/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memoryEnabled: checked }),
    });
  }

  async function addItem(e) {
    e.preventDefault();
    if (!topic.trim()) return;
    setError("");
    const res = await api("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: topic.trim(), note: note.trim() }),
    });
    if (!res.ok) {
      setError("Could not add memory item");
      return;
    }
    setTopic("");
    setNote("");
    refresh();
  }

  async function saveEdit(id) {
    if (!editTopic.trim()) return;
    const res = await api(`/api/memory/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: editTopic.trim(), note: editNote.trim() }),
    });
    if (res.ok) {
      setEditingId(null);
      refresh();
    }
  }

  async function removeItem(id) {
    await api(`/api/memory/${id}`, { method: "DELETE" });
    refresh();
  }

  return (
    <div className="memoryPanel">
      <label className="notesToggle">
        <input
          type="checkbox"
          checked={memoryEnabled}
          onChange={(e) => toggleEnabled(e.target.checked)}
        />
        Remember weak topics (from quizzes and chat)
      </label>

      <form className="memoryForm" onSubmit={addItem}>
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Weak topic (e.g. SQL joins)"
        />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note"
        />
        <button type="submit">Add</button>
      </form>
      {error && <div className="learnError">{error}</div>}

      <div className="memoryList">
        {items.length === 0 && (
          <div className="learnEmpty">
            No weak topics saved yet. Low quiz scores (&lt; 70%) or messages
            like "I struggle with ..." are saved here when memory is on.
          </div>
        )}
        {items.map((item) => (
          <div key={item._id} className="memoryItem">
            {editingId === item._id ? (
              <div className="memoryEdit">
                <input
                  value={editTopic}
                  onChange={(e) => setEditTopic(e.target.value)}
                />
                <input
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Note"
                />
                <button onClick={() => saveEdit(item._id)}>Save</button>
                <button onClick={() => setEditingId(null)}>Cancel</button>
              </div>
            ) : (
              <>
                <div className="memoryMain">
                  <strong>{item.topic}</strong>
                  <span className="memorySource">{item.source}</span>
                  {item.note && <div className="memoryNote">{item.note}</div>}
                </div>
                <div className="memoryActions">
                  <button
                    onClick={() => {
                      setEditingId(item._id);
                      setEditTopic(item.topic);
                      setEditNote(item.note || "");
                    }}
                  >
                    Edit
                  </button>
                  <button onClick={() => removeItem(item._id)}>Delete</button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Chat({ auth, onLogout }) {
  const [conversations, setConversations] = useState([]);
  const [notes, setNotes] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [useNotes, setUseNotes] = useState(true);
  const [appMode, setAppMode] = useState("answer");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [accountError, setAccountError] = useState("");
  const abortRef = useRef(null);
  const bottomRef = useRef(null);

  async function api(path, options = {}) {
    const res = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${auth.token}`,
      },
    });
    if (res.status === 401) onLogout();
    return res;
  }

  async function loadList() {
    try {
      const res = await api("/api/conversations");
      if (res.ok) setConversations(await res.json());
    } catch {
      // ignore for now
    }
  }

  async function loadNotes() {
    try {
      const res = await api("/api/notes");
      if (res.ok) setNotes(await res.json());
    } catch {
      // ignore for now
    }
  }

  useEffect(() => {
    loadList();
    loadNotes();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function onFile(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || uploading) return;
    setUploadError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await api("/api/notes", { method: "POST", body: form });
      if (!res.ok) {
        let msg = "Upload failed";
        try {
          msg = (await res.json()).error || msg;
        } catch {
          // keep default message
        }
        setUploadError(msg);
      } else {
        await loadNotes();
      }
    } catch {
      setUploadError("Could not reach the server");
    } finally {
      setUploading(false);
    }
  }

  async function removeNote(id) {
    if (uploading) return;
    await api(`/api/notes/${id}`, { method: "DELETE" });
    loadNotes();
  }

  async function openConversation(id) {
    if (loading) return;
    const res = await api(`/api/conversations/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    setActiveId(id);
    setMessages(
      data.messages.map((m) => ({
        role: m.role,
        text: m.content,
        useNotes: Boolean(m.useNotes || (m.sources && m.sources.length > 0)),
        sources: m.sources || [],
        memoryUsed: m.memoryUsed || [],
      }))
    );
  }

  function newChat() {
    if (loading) return;
    setActiveId(null);
    setMessages([]);
  }

  async function removeConversation(id) {
    if (loading) return;
    await api(`/api/conversations/${id}`, { method: "DELETE" });
    if (id === activeId) newChat();
    loadList();
  }

  async function runChat({ body }) {
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await api("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        let errMsg = "Server error";
        try {
          errMsg = (await res.json()).error || errMsg;
        } catch {
          // keep default message
        }
        throw new Error(errMsg);
      }

      const newId = res.headers.get("X-Conversation-Id");
      if (newId && !activeId) setActiveId(newId);

      let sources = [];
      try {
        sources = JSON.parse(
          decodeURIComponent(res.headers.get("X-Sources") || "[]")
        );
      } catch {
        sources = [];
      }
      let memoryUsed = [];
      try {
        memoryUsed = JSON.parse(
          decodeURIComponent(res.headers.get("X-Memory-Used") || "[]")
        );
      } catch {
        memoryUsed = [];
      }
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = {
          ...copy[copy.length - 1],
          sources,
          memoryUsed,
        };
        return copy;
      });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((m) => {
          const copy = [...m];
          const last = copy[copy.length - 1];
          copy[copy.length - 1] = { ...last, text: last.text + chunk };
          return copy;
        });
      }
    } catch (err) {
      if (err.name === "AbortError") {
        setMessages((m) => {
          const copy = [...m];
          const last = copy[copy.length - 1];
          if (last && last.role === "assistant" && !last.text) {
            copy[copy.length - 1] = { ...last, text: "(Stopped)" };
          }
          return copy;
        });
      } else {
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = {
            role: "assistant",
            text: `Error: ${err.message || "could not get a reply."}`,
            useNotes: false,
            sources: [],
          };
          return copy;
        });
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
      loadList();
    }
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [
      ...m,
      { role: "user", text, sources: [] },
      { role: "assistant", text: "", useNotes, sources: [] },
    ]);
    await runChat({
      body: {
        conversationId: activeId,
        message: text,
        useNotes,
      },
    });
  }

  function stop() {
    abortRef.current?.abort();
  }

  async function regenerate() {
    if (loading || !activeId) return;
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setMessages((m) => {
      const copy = [...m];
      if (copy.length > 0 && copy[copy.length - 1].role === "assistant") {
        copy[copy.length - 1] = {
          role: "assistant",
          text: "",
          useNotes,
          sources: [],
        };
      } else {
        copy.push({ role: "assistant", text: "", useNotes, sources: [] });
      }
      return copy;
    });
    await runChat({
      body: {
        conversationId: activeId,
        message: lastUser.text,
        useNotes,
        regenerate: true,
      },
    });
  }

  async function deleteAccount() {
    setAccountError("");
    try {
      const res = await api("/api/auth/account", { method: "DELETE" });
      if (!res.ok) {
        let msg = "Could not delete account";
        try {
          msg = (await res.json()).error || msg;
        } catch {
          // keep default message
        }
        setAccountError(msg);
        return;
      }
      onLogout();
    } catch {
      setAccountError("Could not reach the server");
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <button className="newChat" onClick={newChat}>
          + New chat
        </button>

        <div className="sideTitle">My notes</div>
        <label className={"uploadBtn" + (uploading ? " disabled" : "")}>
          {uploading
            ? "Uploading... please wait"
            : "Upload notes (.txt, .md, .pdf)"}
          <input
            type="file"
            accept=".txt,.md,.pdf"
            hidden
            onChange={onFile}
            disabled={uploading}
          />
        </label>
        {uploadError && <div className="uploadError">{uploadError}</div>}
        <ul className="noteList">
          {notes.map((n) => (
            <li key={n._id}>
              <span title={n.name}>
                {n.name} ({n.chunkCount})
              </span>
              <button onClick={() => removeNote(n._id)} title="Delete note">
                x
              </button>
            </li>
          ))}
          {notes.length === 0 && <li className="empty">No notes yet</li>}
        </ul>

        <div className="sideTitle">Chats</div>
        <ul className="chatList">
          {conversations.map((c) => (
            <li key={c._id} className={c._id === activeId ? "active" : ""}>
              <span onClick={() => openConversation(c._id)}>{c.title}</span>
              <button onClick={() => removeConversation(c._id)} title="Delete">
                x
              </button>
            </li>
          ))}
        </ul>

        <div className="account">
          <span>{auth.email}</span>
          <button onClick={onLogout}>Log out</button>
          {!confirmDelete ? (
            <button
              className="deleteAccountBtn"
              onClick={() => setConfirmDelete(true)}
            >
              Delete account
            </button>
          ) : (
            <div className="confirmDelete">
              <span>Delete all notes & chats?</span>
              <div className="confirmActions">
                <button className="dangerBtn" onClick={deleteAccount}>
                  Confirm
                </button>
                <button onClick={() => setConfirmDelete(false)}>Cancel</button>
              </div>
            </div>
          )}
          {accountError && <div className="uploadError">{accountError}</div>}
        </div>
      </aside>

      <main className="chat">
        <div className="chatHeader">
          <h1>Study Assistant</h1>
          <div className="modeSwitch">
            <button
              className={appMode === "answer" ? "active" : ""}
              onClick={() => setAppMode("answer")}
            >
              Answer mode
            </button>
            <button
              className={appMode === "learn" ? "active" : ""}
              onClick={() => setAppMode("learn")}
            >
              Learn mode
            </button>
            <button
              className={appMode === "memory" ? "active" : ""}
              onClick={() => setAppMode("memory")}
            >
              Memory
            </button>
          </div>
        </div>
        {appMode === "learn" ? (
          <LearnPanel api={api} notes={notes} />
        ) : appMode === "memory" ? (
          <MemoryPanel api={api} />
        ) : (
          <>
            <label className="notesToggle">
              <input
                type="checkbox"
                checked={useNotes}
                onChange={(e) => setUseNotes(e.target.checked)}
              />
              Answer only from my notes
              {useNotes && notes.length === 0 && " (upload notes first)"}
            </label>
            <div className="messages">
              {messages.map((m, i) => (
                <div key={i} className={"msg " + m.role}>
                  {m.text || "..."}
                  {m.role === "assistant" && (
                    <SourceList text={m.text} sources={m.sources} />
                  )}
                  {m.role === "assistant" &&
                    m.memoryUsed &&
                    m.memoryUsed.length > 0 && (
                      <div className="memoryBadge">
                        Memory used: {m.memoryUsed.join(", ")}
                      </div>
                    )}
                  {m.role === "assistant" && m.useNotes && m.text && (
                    <div className="warningNote">
                      Answers can be wrong; check the sources.
                    </div>
                  )}
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
            <div className="inputRow">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder="Ask a question..."
              />
              {loading ? (
                <button onClick={stop}>Stop</button>
              ) : (
                <>
                  <button onClick={send}>Send</button>
                  {activeId &&
                    messages.some((m) => m.role === "user") && (
                      <button onClick={regenerate}>Regenerate</button>
                    )}
                </>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default function App() {
  const [auth, setAuth] = useState(() => {
    try {
      const raw = localStorage.getItem("auth");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  function handleAuth(token, email) {
    const value = { token, email };
    localStorage.setItem("auth", JSON.stringify(value));
    setAuth(value);
  }

  function logout() {
    localStorage.removeItem("auth");
    setAuth(null);
  }

  if (!auth) return <Login onAuth={handleAuth} />;
  return <Chat auth={auth} onLogout={logout} />;
}