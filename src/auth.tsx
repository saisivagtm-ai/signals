import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { AUTH_ENABLED, supabase, authHeaders } from "./lib/supabase";

const AI_BACKEND = "";

interface AuthState {
  ready: boolean; // finished restoring the session
  session: Session | null;
  email: string | null;
  role: string; // from JWT app_metadata when present
  signOut: () => Promise<void>;
}

const AuthCtx = createContext<AuthState>({ ready: true, session: null, email: null, role: "member", signOut: async () => {} });
export const useAuth = () => useContext(AuthCtx);

// Best-effort login/logout logging (the backend writes auth_events).
async function notifyAuthEvent(type: "login" | "logout", token: string | null) {
  if (!token) return;
  try {
    await fetch(`${AI_BACKEND}/auth/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type }),
    });
  } catch {
    /* non-critical */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!AUTH_ENABLED);
  const [role, setRole] = useState("member");

  useEffect(() => {
    if (!AUTH_ENABLED || !supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setReady(true);
      // Supabase fires SIGNED_IN repeatedly (load, token check, tab focus) — log only ONE login per
      // browser-tab session (sessionStorage survives refreshes, resets on a new tab / after sign-out).
      if (event === "SIGNED_IN" && !sessionStorage.getItem("cp_login_logged")) {
        sessionStorage.setItem("cp_login_logged", "1");
        void notifyAuthEvent("login", s?.access_token ?? null);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Role lives in the profiles table (not the JWT), so fetch it from the backend /me once signed in.
  useEffect(() => {
    if (!AUTH_ENABLED || !session) {
      setRole("member");
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`${AI_BACKEND}/me`, { headers: await authHeaders() });
        if (res.ok && !cancelled) setRole(((await res.json()).role as string) ?? "member");
      } catch {
        /* keep default */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const signOut = async () => {
    await notifyAuthEvent("logout", session?.access_token ?? null);
    sessionStorage.removeItem("cp_login_logged"); // so the next sign-in logs a fresh login
    await supabase?.auth.signOut();
  };

  return (
    <AuthCtx.Provider value={{ ready, session, email: session?.user?.email ?? null, role, signOut }}>
      {children}
    </AuthCtx.Provider>
  );
}

/** Gates the app behind login when auth is enabled. Renders children unchanged when it's not. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { ready, session } = useAuth();
  if (!AUTH_ENABLED) return <>{children}</>;
  if (!ready) return <div className="grid min-h-screen place-items-center text-sm text-ink-mute">Loading…</div>;
  if (!session) return <Login />;
  return <>{children}</>;
}

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [msg, setMsg] = useState("");

  // Primary: password sign-in — no email sent, so it never hits Supabase's email rate limit.
  const signInPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim() || !password) return;
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setMsg(error.message.toLowerCase().includes("invalid") ? "Wrong email or password." : error.message);
    // success → onAuthStateChange flips the app in automatically
  };

  // Secondary: magic link (depends on email; subject to Supabase's rate limit).
  const sendLink = async () => {
    if (!supabase || !email.trim()) {
      setMsg("Enter your email first.");
      return;
    }
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) setMsg(error.message.toLowerCase().includes("rate") ? "Email limit reached — use your password instead." : error.message);
    else setLinkSent(true);
  };

  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-lg font-semibold">ShipSense Signal</h1>
        <p className="mt-1 text-sm text-ink-mute">Expansion intelligence — sign in to continue.</p>
        {linkSent ? (
          <div className="mt-6 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            Check <span className="font-medium">{email}</span> for a login link.
          </div>
        ) : (
          <form onSubmit={signInPassword} className="mt-6 space-y-3">
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
            <button type="submit" disabled={busy} className="btn w-full justify-center">
              {busy ? "Signing in…" : "Sign in"}
            </button>
            <button type="button" onClick={sendLink} disabled={busy} className="w-full text-center text-xs text-ink-mute hover:text-ink-soft">
              or email me a login link instead
            </button>
            {msg && <p className="text-xs text-rose-600">{msg}</p>}
          </form>
        )}
        <p className="mt-4 text-[11px] text-ink-mute">Access is invite-only. Contact your admin to be added.</p>
      </div>
    </div>
  );
}
