"use client";
import { useEffect, useRef, useState } from "react";
import { STARTER_QUESTIONS } from "@/lib/assistant/prompt";
import { IconClose, IconSend, IconSpark } from "./icons";
import { Markdown } from "./Markdown";

type Turn = { role: "user" | "assistant"; content: string };

export default function Assistant() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [turns]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const history: Turn[] = [...turns, { role: "user", content: q }];
    setTurns([...history, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    try {
      const r = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Keep the last 20 turns so long chats stay fast.
        body: JSON.stringify({ messages: history.slice(-20).filter((t) => t.content) }),
      });
      if (r.status === 401) { window.location.href = "/login"; return; }
      if (!r.ok || !r.body) {
        const body = await r.json().catch(() => ({}));
        throw new Error(body.error ?? "Claude isn't available right now.");
      }
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        setTurns([...history, { role: "assistant", content: text }]);
      }
    } catch (e) {
      setTurns([...history, { role: "assistant", content: e instanceof Error ? e.message : "That didn't work. Try again in a moment." }]);
    } finally {
      setBusy(false);
    }
  }

  // Other screens can open the assistant with a question (for example "Ask Claude for a plan").
  const askRef = useRef(ask);
  askRef.current = ask;
  useEffect(() => {
    const onAsk = (e: Event) => {
      setOpen(true);
      askRef.current(String((e as CustomEvent).detail ?? ""));
    };
    window.addEventListener("ask-claude", onAsk);
    return () => window.removeEventListener("ask-claude", onAsk);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => box.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open)
    return (
      <button className="btn lg ask-fab" aria-label="Ask Claude" onClick={() => setOpen(true)}>
        <IconSpark /> <span className="fab-label">Ask Claude</span>
      </button>
    );

  return (
    <section className="chat" role="dialog" aria-label="Ask Claude">
      <div className="chat-head">
        <IconSpark />
        <div style={{ flex: 1 }}>
          <h3>Ask Claude</h3>
          <p className="small muted">Claude can see everything in your planner.</p>
        </div>
        {turns.length > 0 && <button className="btn ghost sm" onClick={() => setTurns([])} disabled={busy}>New chat</button>}
        <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><IconClose /></button>
      </div>
      <div className="chat-log" ref={log} aria-live="polite">
        {turns.length === 0 && (
          <div className="stack">
            <p className="muted">Ask anything about the wedding. Seating ideas are a good place to start.</p>
            {STARTER_QUESTIONS.map((q) => (
              <button key={q} className="starter" onClick={() => ask(q)}>{q}</button>
            ))}
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className={`msg ${t.role}`}>
            {t.role === "assistant" ? (t.content ? <Markdown text={t.content} /> : <span className="typing">Claude is thinking…</span>) : t.content}
          </div>
        ))}
      </div>
      <form className="chat-form" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
        <textarea
          ref={box}
          rows={1}
          value={input}
          placeholder="Ask about seating, guests…"
          aria-label="Your question"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(input); }
          }}
        />
        <button className="btn lg" disabled={busy || !input.trim()} aria-label="Send"><IconSend /></button>
      </form>
    </section>
  );
}
