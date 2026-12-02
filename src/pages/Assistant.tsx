import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useData } from "../store";
import { Card, CopyButton, PageHeader } from "../components/ui";
import { streamChat, CHAT_MODELS, loadSession, type ChatStreamEvent } from "../lib/chatClient";
import { ChatSidebar } from "../components/ChatSidebar";

interface Msg {
  role: "user" | "assistant";
  content: string;
  mentions?: string[];
}

const SUGGESTIONS = [
  "Top 10 accounts to act on this week and why",
  "How is Vantage / SmartAlloc / Nova penetration across the portfolio?",
  "Which Mid-tier accounts are Ready-now with Nova whitespace?",
  "What objections should I expect from Auralux Beauty, and how do I handle them?",
];

export function Assistant() {
  const accounts = useData((s) => s.accounts);
  const [params] = useSearchParams();
  const focus = params.get("account") ?? undefined;

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState(CHAT_MODELS[0].id);
  const [busy, setBusy] = useState(false);
  const [activity, setActivity] = useState<string | null>(null);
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

  // Known account names (longest first) for linkifying mentions in answers.
  const accountNames = useMemo(() => accounts.map((a) => a.account).sort((a, b) => b.length - a.length), [accounts]);
  const findMentions = (text: string) => {
    const lc = text.toLowerCase();
    return accountNames.filter((n) => lc.includes(n.toLowerCase())).slice(0, 12);
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activity]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    const history: Msg[] = [...messages, { role: "user", content: text }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    setActivity(null);
    abortRef.current = new AbortController();

    const apiMessages = history.map((m) => ({ role: m.role, content: m.content }));
    await streamChat(
      { messages: apiMessages, model, account: focus, session_id: sessionId },
      (e: ChatStreamEvent) => {
        if (e.type === "session") {
          setSessionId(e.id);
          setReloadSignal((n) => n + 1);
        } else if (e.type === "tool") setActivity(e.phase === "start" ? (e.label ?? e.name) : null);
        else if (e.type === "token")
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
    );
    setActivity(null);
    setBusy(false);
    setReloadSignal((n) => n + 1); // refresh the history list (title/order)
    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last?.role === "assistant") next[next.length - 1] = { ...last, mentions: findMentions(last.content) };
      return next;
    });
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-150px)] max-w-5xl gap-3">
      <ChatSidebar agent="assistant" sessionId={sessionId} reloadSignal={reloadSignal} onNew={newChat} onOpen={openSession} />
      <div className="flex min-w-0 flex-1 flex-col">
      <div className="mb-3">
        <PageHeader
          title="Assistant"
          subtitle={<>Ask anything about the portfolio, an account, or a call.{focus && <> Focused on <span className="font-medium text-ink">{focus}</span>.</>}</>}
          actions={
            <select className="input" value={model} onChange={(e) => setModel(e.target.value)} title="Pick depth vs speed per question">
              {CHAT_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          }
        />
        <p className="mt-1 text-xs text-ink-mute">
          <span className="font-medium">Demo mode</span> — replies are pre-written and composed in your browser from the fictional demo data.
        </p>
      </div>

      <Card className="flex flex-1 flex-col overflow-hidden p-0">
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 && (
            <div className="space-y-3">
              <p className="text-sm text-ink-mute">Try one of these, or ask your own:</p>
              <div className="flex flex-wrap gap-2">
                {(focus ? [`How should I prepare for a call with ${focus}?`, `What objections should I expect from ${focus}?`, ...SUGGESTIONS] : SUGGESTIONS).map((s) => (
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
                    {m.mentions && m.mentions.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-ink-mute">Accounts:</span>
                        {m.mentions.map((n) => (
                          <Link key={n} to={`/account/${encodeURIComponent(n)}`} className="pill bg-indigo-50 text-indigo-700 hover:bg-indigo-100">
                            {n}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  m.content
                )}
              </div>
            </div>
          ))}

          {activity && (
            <div className="flex items-center gap-2 text-xs text-ink-mute">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
              {activity}…
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          className="flex items-center gap-2 border-t border-slate-200 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            className="input flex-1"
            placeholder="Ask about accounts, plays, call prep, objections…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
          />
          <button className="btn btn-primary" disabled={busy || !input.trim()}>
            {busy ? "…" : "Send"}
          </button>
        </form>
      </Card>
      </div>
    </div>
  );
}
