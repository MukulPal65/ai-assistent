import { useEffect, useRef, useState } from "react";
import "./App.css";

const API = "http://localhost:5000";

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  async function loadList() {
    try {
      const res = await fetch(`${API}/api/conversations`);
      setConversations(await res.json());
    } catch {
      // ignore for now
    }
  }

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function openConversation(id) {
    if (loading) return;
    const res = await fetch(`${API}/api/conversations/${id}`);
    const data = await res.json();
    setActiveId(id);
    setMessages(data.messages.map((m) => ({ role: m.role, text: m.content })));
  }

  function newChat() {
    if (loading) return;
    setActiveId(null);
    setMessages([]);
  }

  async function removeConversation(id) {
    if (loading) return;
    await fetch(`${API}/api/conversations/${id}`, { method: "DELETE" });
    if (id === activeId) newChat();
    loadList();
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    setLoading(true);
    setMessages((m) => [
      ...m,
      { role: "user", text },
      { role: "assistant", text: "" },
    ]);

    try {
      const res = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: activeId, message: text }),
      });
      if (!res.ok) throw new Error("Server error");

      const newId = res.headers.get("X-Conversation-Id");
      if (newId && !activeId) setActiveId(newId);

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
    } catch {
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = {
          role: "assistant",
          text: "Error: could not get a reply.",
        };
        return copy;
      });
    } finally {
      setLoading(false);
      loadList();
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <button className="newChat" onClick={newChat}>
          + New chat
        </button>
        <ul>
          {conversations.map((c) => (
            <li key={c._id} className={c._id === activeId ? "active" : ""}>
              <span onClick={() => openConversation(c._id)}>{c.title}</span>
              <button onClick={() => removeConversation(c._id)} title="Delete">
                x
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <main className="chat">
        <h1>Study Assistant</h1>
        <div className="messages">
          {messages.map((m, i) => (
            <div key={i} className={"msg " + m.role}>
              {m.text || "..."}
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
          <button onClick={send} disabled={loading}>
            Send
          </button>
        </div>
      </main>
    </div>
  );
}