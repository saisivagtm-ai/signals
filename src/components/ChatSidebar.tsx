import { useEffect, useState } from "react";
import { AUTH_ENABLED } from "../lib/supabase";
import { listSessions, deleteSession, type ChatAgent, type ChatSession } from "../lib/chatClient";

// History sidebar for the Assistant + Call Intel chats: New chat, list of saved chats, open, delete.
// Renders nothing when auth is off (local dev) since there's no backend to persist to.
export function ChatSidebar({
  agent,
  sessionId,
  reloadSignal,
  onNew,
  onOpen,
}: {
  agent: ChatAgent;
  sessionId: string | null;
  reloadSignal: number;
  onNew: () => void;
  onOpen: (id: string) => void;
}) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  useEffect(() => {
    if (AUTH_ENABLED) void listSessions(agent).then(setSessions);
  }, [agent, reloadSignal]);

  if (!AUTH_ENABLED) return null;
  return (
    <aside className="hidden w-56 shrink-0 flex-col md:flex">
      <button className="btn btn-primary mb-2 w-full justify-center" onClick={onNew}>
        + New chat
      </button>
      <div className="flex-1 space-y-0.5 overflow-y-auto">
        {sessions.length === 0 && <p className="px-2 py-1 text-xs text-ink-mute">No saved chats yet.</p>}
        {sessions.map((s) => (
          <div
            key={s.id}
            className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm ${s.id === sessionId ? "bg-slate-100 font-medium" : "hover:bg-slate-50"}`}
          >
            <button className="flex-1 truncate text-left" title={s.title ?? ""} onClick={() => onOpen(s.id)}>
              {s.title || "Untitled"}
            </button>
            <button
              className="text-xs text-ink-mute opacity-0 transition group-hover:opacity-100"
              title="Delete chat"
              onClick={async () => {
                await deleteSession(s.id);
                setSessions((x) => x.filter((y) => y.id !== s.id));
                if (s.id === sessionId) onNew();
              }}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}
