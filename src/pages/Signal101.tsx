import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Card, CopyButton, PageHeader } from "../components/ui";
import { streamChat, loadSession, type ChatStreamEvent } from "../lib/chatClient";
import { ChatSidebar } from "../components/ChatSidebar";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "What is dormant?",
  "How is the Sentiment Score calculated?",
  "What is Play firing by tier?",
  "Explain Vantage vs SmartAlloc vs Nova simply",
  "What does Ready-now mean?",
  "What is whitespace?",
];

// Signal 101 — the product-training bot. Explains how the product works in plain, simple terms.
// Haiku-only, history-backed (agent="trainer"), no data tools.
export function Signal101() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [reloadSignal, setReloadSignal] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  function newChat() {
    setMessages([]);
    setSessionId(null);
    setInput("");
  }
  async function openSession(id: string) {
    const msgs = await loadSession(id);
    setMessages(msgs.map((m) => ({ role: m.role, content: m.content })));
    setSessionId(id);
  }

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    const history: Msg[] = [...messages, { role: "user", content: text }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    abortRef.current = new AbortController();

    await streamChat(
      { messages: history.map((m) => ({ role: m.role, content: m.content })), model: "demo-model", session_id: sessionId },
      (e: ChatStreamEvent) => {
        if (e.type === "session") {
          setSessionId(e.id);
          setReloadSignal((n) => n + 1);
        } else if (e.type === "token")
          setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            next[next.length - 1] = { ...last, content: last.content + e.text };
            return next;
          });
        else if (e.type === "error")
          setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            next[next.length - 1] = { ...last, content: (last.content || "") + `\n\n_⚠ ${e.message}_` };
            return next;
          });
      },
      abortRef.current.signal,
      "/product-help",
    );
    setBusy(false);
    setReloadSignal((n) => n + 1);
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-150px)] max-w-5xl gap-3">
      <ChatSidebar agent="trainer" sessionId={sessionId} reloadSignal={reloadSignal} onNew={newChat} onOpen={openSession} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mb-3">
          <PageHeader
            title="Signal 101"
            subtitle="New here? Ask how anything in the product works — scores, plays, bands — in plain English."
          />
          <p className="mt-1 text-xs text-ink-mute">Simple, example-led answers. Demo replies. For account data, use the Assistant.</p>
        </div>

        <Card className="flex flex-1 flex-col overflow-hidden p-0">
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-ink-mute">Try one of these, or ask your own:</p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} className="pill bg-slate-100 text-ink-soft hover:bg-slate-200" onClick={() => send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                <div className={m.role === "user" ? "max-w-[85%] rounded-2xl bg-ink px-3 py-2 text-sm text-white" : "max-w-full"}>
                  {m.role === "assistant" ? (
                    <div className="md text-sm leading-relaxed text-ink-soft">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content || (busy && i === messages.length - 1 ? "…" : "")}</ReactMarkdown>
                      {m.content && !(busy && i === messages.length - 1) && (
                        <div className="mt-1"><CopyButton text={m.content} className="btn btn-ghost btn-sm" /></div>
                      )}
                    </div>
                  ) : (
                    m.content
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <form
            className="flex items-center gap-2 border-t border-slate-200 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input className="input flex-1" placeholder="Ask how something works — e.g. 'what is the Sentiment Score?'" value={input} onChange={(e) => setInput(e.target.value)} disabled={busy} />
            <button className="btn btn-primary" disabled={busy || !input.trim()}>
              {busy ? "…" : "Send"}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
