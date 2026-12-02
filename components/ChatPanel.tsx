"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Message = { role: "user" | "model"; content: string };

const panelStyle: React.CSSProperties = {
  position: "fixed", zIndex: 30, right: 20, top: 78, bottom: 20,
  width: "min(390px, calc(100vw - 32px))", display: "flex", flexDirection: "column",
  background: "rgba(5, 8, 14, 0.94)", border: "1px solid rgba(255,48,70,.45)",
  borderRadius: 14, boxShadow: "0 0 35px rgba(255,48,70,.12)", color: "#e9f1ff",
  backdropFilter: "blur(18px)", overflow: "hidden",
};

export default function ChatPanel() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ultron-chat-v1");
      if (saved) {
        const parsed = JSON.parse(saved) as Message[];
        if (Array.isArray(parsed)) setMessages(parsed.slice(-30));
      }
    } catch {
      localStorage.removeItem("ultron-chat-v1");
    }
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    try {
      localStorage.setItem("ultron-chat-v1", JSON.stringify(messages.slice(-30)));
    } catch {
      // Chat still works when browser storage is unavailable.
    }
  }, [messages]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }].slice(-30);
    setMessages(next);
    setInput("");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ULTRON could not reply.");
      setMessages((current) => [...current, { role: "model", content: data.reply }].slice(-30));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen((value) => !value)}
        style={{ position: "fixed", zIndex: 31, right: 20, top: 20, padding: "11px 16px",
          border: "1px solid #ff3046", borderRadius: 8, color: "#ff6475",
          background: "rgba(10,8,14,.88)", letterSpacing: ".12em", fontWeight: 700,
          cursor: "pointer", boxShadow: "0 0 18px rgba(255,48,70,.16)" }}>
        {open ? "CLOSE COMMS" : "OPEN COMMS"}
      </button>
      {open && (
        <section style={panelStyle} aria-label="ULTRON chat">
          <header style={{ padding: "16px 18px", borderBottom: "1px solid rgba(255,48,70,.25)" }}>
            <div style={{ color: "#ff5268", fontSize: 12, letterSpacing: ".2em" }}>U.L.T.R.O.N. / COMMS</div>
            <div style={{ color: "#9aa9bd", fontSize: 11, marginTop: 5 }}>AI LINK · GEMINI 2.5 FLASH</div>
          </header>
          <div style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            {messages.length === 0 && <p style={{ color: "#aab6c8", fontSize: 13, lineHeight: 1.6 }}>
              Systems standing by. Send a message to start a conversation.
            </p>}
            {messages.map((message, index) => (
              <div key={index} style={{ alignSelf: message.role === "user" ? "flex-end" : "flex-start",
                maxWidth: "90%", padding: "10px 12px", borderRadius: 10,
                background: message.role === "user" ? "rgba(255,48,70,.15)" : "rgba(74,190,220,.09)",
                border: "1px solid " + (message.role === "user" ? "rgba(255,48,70,.3)" : "rgba(74,190,220,.2)"),
                fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
                <div style={{ fontSize: 9, letterSpacing: ".16em", color: message.role === "user" ? "#ff7787" : "#69d5e8", marginBottom: 5 }}>
                  {message.role === "user" ? "YOU" : "ULTRON"}
                </div>
                {message.content}
              </div>
            ))}
            {busy && <div style={{ color: "#69d5e8", fontSize: 12 }}>ULTRON is processing…</div>}
            <div ref={endRef} />
          </div>
          {error && <div role="alert" style={{ color: "#ff8793", padding: "0 14px 8px", fontSize: 12 }}>{error}</div>}
          <form onSubmit={send} style={{ display: "flex", gap: 8, padding: 12, borderTop: "1px solid rgba(255,48,70,.25)" }}>
            <input value={input} onChange={(event) => setInput(event.target.value)}
              placeholder="Message ULTRON…" aria-label="Message ULTRON"
              style={{ minWidth: 0, flex: 1, padding: "12px", borderRadius: 8,
                border: "1px solid rgba(150,170,200,.25)", background: "#090e18",
                color: "#fff", outline: "none" }} />
            <button disabled={busy || !input.trim()} type="submit"
              style={{ padding: "0 14px", borderRadius: 8, border: 0, background: "#ff3046",
                color: "white", fontWeight: 700, cursor: "pointer", opacity: busy ? .6 : 1 }}>SEND</button>
          </form>
          <div style={{ padding: "0 14px 10px", fontSize: 10, color: "#718096" }}>
            Recent chats are saved in this browser only. Avoid entering sensitive information.
          </div>
        </section>
      )}
    </>
  );
}
