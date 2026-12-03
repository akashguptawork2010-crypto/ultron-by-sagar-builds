"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Message = { role: "user" | "model"; content: string };

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionConstructor = new () => RecognitionLike;
type SpeechWindow = Window & {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
};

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
  const [voiceMode, setVoiceMode] = useState(false);
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("Voice standby");
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const voiceModeRef = useRef(false);
  const speakingRef = useRef(false);
  const waitingForCommandRef = useRef(false);
  const voiceOutputRef = useRef(false);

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

  useEffect(() => {
    voiceOutputRef.current = voiceOutput;
  }, [voiceOutput]);

  useEffect(() => () => {
    voiceModeRef.current = false;
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  function speakReply(text: string) {
    if (!voiceOutputRef.current || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    speakingRef.current = true;
    recognitionRef.current?.stop();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-IN";
    utterance.rate = 1;
    utterance.onend = () => {
      speakingRef.current = false;
      if (voiceModeRef.current) {
        window.setTimeout(() => {
          try { recognitionRef.current?.start(); } catch { /* already starting */ }
        }, 350);
      }
    };
    utterance.onerror = () => {
      speakingRef.current = false;
      if (voiceModeRef.current) {
        window.setTimeout(() => {
          try { recognitionRef.current?.start(); } catch { /* already starting */ }
        }, 350);
      }
    };
    window.speechSynthesis.speak(utterance);
  }

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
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
      const reply = String(data.reply ?? "");
      setMessages((current) => [...current, { role: "model", content: reply }].slice(-30));
      speakReply(reply);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await sendMessage(input);
  }

  function startVoiceMode() {
    const speechWindow = window as SpeechWindow;
    const SpeechRecognitionAPI = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      setError("Voice recognition is not supported in this browser. Try the latest Chrome.");
      return;
    }
    if (recognitionRef.current) {
      voiceModeRef.current = false;
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    const recognition = new SpeechRecognitionAPI();
    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result?.isFinal) continue;
        const transcript = result[0].transcript.trim();
        if (!transcript) continue;

        if (waitingForCommandRef.current) {
          waitingForCommandRef.current = false;
          setVoiceStatus("Command received");
          void sendMessage(transcript);
          continue;
        }

        const wakeMatch = transcript.match(/hey\s+ultron\b[,:\s-]*(.*)$/i);
        if (wakeMatch) {
          const command = wakeMatch[1].trim();
          if (command) {
            setVoiceStatus("Wake phrase detected");
            void sendMessage(command);
          } else {
            waitingForCommandRef.current = true;
            setVoiceStatus("ULTRON awake — say your command");
          }
        }
      }
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError("Microphone permission was blocked. Allow microphone access in your browser.");
        voiceModeRef.current = false;
        setVoiceMode(false);
        setVoiceStatus("Microphone permission needed");
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        setVoiceStatus("Voice error: " + event.error);
      }
    };
    recognition.onend = () => {
      if (voiceModeRef.current && !speakingRef.current) {
        window.setTimeout(() => {
          try { recognition.start(); } catch { /* recognition may already be starting */ }
        }, 350);
      }
    };
    recognitionRef.current = recognition;
    voiceModeRef.current = true;
    waitingForCommandRef.current = false;
    setVoiceMode(true);
    setError("");
    setVoiceStatus('Listening for "Hey Ultron"');
    try {
      recognition.start();
    } catch {
      setError("Could not start the microphone. Please try again.");
      voiceModeRef.current = false;
      setVoiceMode(false);
      setVoiceStatus("Voice standby");
    }
  }

  function stopVoiceMode() {
    voiceModeRef.current = false;
    waitingForCommandRef.current = false;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setVoiceMode(false);
    setVoiceStatus("Voice standby");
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
            <div style={{ color: "#9aa9bd", fontSize: 11, marginTop: 5 }}>AI LINK · GEMINI</div>
          </header>
          <div style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            {messages.length === 0 && <p style={{ color: "#aab6c8", fontSize: 13, lineHeight: 1.6 }}>
              Systems standing by. Say "Hey Ultron" or send a message to begin.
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
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7, padding: "9px 12px", borderTop: "1px solid rgba(255,48,70,.18)" }}>
            <button type="button" onClick={voiceMode ? stopVoiceMode : startVoiceMode}
              style={{ padding: "8px 10px", borderRadius: 7, border: "1px solid rgba(105,213,232,.45)",
                background: voiceMode ? "rgba(105,213,232,.18)" : "#090e18", color: "#8ce6f3",
                fontSize: 10, fontWeight: 700, cursor: "pointer" }}>
              {voiceMode ? "VOICE LISTENING · STOP" : "ENABLE HEY ULTRON"}
            </button>
            <button type="button" onClick={() => setVoiceOutput((value) => !value)}
              style={{ padding: "8px 10px", borderRadius: 7, border: "1px solid rgba(255,48,70,.35)",
                background: voiceOutput ? "rgba(255,48,70,.16)" : "#090e18", color: "#ff8793",
                fontSize: 10, fontWeight: 700, cursor: "pointer" }}>
              {voiceOutput ? "VOICE REPLIES · ON" : "VOICE REPLIES · OFF"}
            </button>
          </div>
          <div style={{ padding: "0 14px 8px", color: "#69d5e8", fontSize: 10 }}>{voiceStatus}</div>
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
            Voice recognition starts only when enabled. Recent chats are saved in this browser only. Avoid entering sensitive information.
          </div>
        </section>
      )}
    </>
  );
}
