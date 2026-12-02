import { useEffect } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { PartialBanner } from "./PartialBanner";
import { AskLauncher } from "./AskLauncher";
import { Signal101Launcher } from "./Signal101Launcher";
import { useData } from "../store";
import { useAuth } from "../auth";
import { AUTH_ENABLED } from "../lib/supabase";

const NAV = [
  { to: "/", label: "Command Center", end: true },
  { to: "/explorer", label: "Opportunity Explorer" },
  { to: "/plays", label: "Strategic Plays" },
  { to: "/analytics", label: "Product Analytics" },
  { to: "/segments", label: "Segments" },
  { to: "/usage", label: "Usage" },
  { to: "/call-intel", label: "Call Intel" },
  { to: "/assistant", label: "Assistant" },
  { to: "/signal-101", label: "Signal 101" },
  { to: "/admin", label: "Admin / Data", adminOnly: true },
];

export function Layout() {
  const status = useData((s) => s.status);
  const error = useData((s) => s.error);
  const load = useData((s) => s.load);
  const { role } = useAuth();
  const nav = NAV.filter((n) => !n.adminOnly || !AUTH_ENABLED || role === "admin");
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="flex items-center gap-6 px-4 py-2.5">
          <NavLink to="/" className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-ink text-sm font-bold text-white">CS</span>
            <span className="text-sm font-semibold">ShipSense Signal</span>
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">Demo · fictional data</span>
          </NavLink>
          <nav className="flex flex-1 flex-wrap items-center gap-1">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                    isActive ? "bg-ink text-white" : "text-ink-soft hover:bg-slate-100"
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <UserMenu />
        </div>
        <PartialBanner />
      </header>
      <main className="mx-auto max-w-[1400px] px-4 py-5">
        {status === "ready" ? (
          <Outlet />
        ) : status === "error" ? (
          <div className="card p-8 text-center text-sm text-rose-600">
            Failed to load engine data ({error}). Run <code className="rounded bg-slate-100 px-1">python etl/run.py</code> to
            publish <code className="rounded bg-slate-100 px-1">web/public/data/account_facts.json</code>.
          </div>
        ) : (
          <div className="card p-8 text-center text-sm text-ink-mute">Loading expansion signals…</div>
        )}
      </main>
      {status === "ready" && <AskLauncher />}
      {status === "ready" && <Signal101Launcher />}
    </div>
  );
}

function UserMenu() {
  const { email, signOut } = useAuth();
  if (!AUTH_ENABLED || !email) return null;
  return (
    <div className="flex items-center gap-2">
      <span className="hidden max-w-[160px] truncate text-xs text-ink-mute sm:block" title={email}>
        {email}
      </span>
      <button onClick={() => void signOut()} className="rounded-lg px-2 py-1 text-xs font-medium text-ink-soft hover:bg-slate-100" title="Sign out">
        Sign out
      </button>
    </div>
  );
}
