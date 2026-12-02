import { Link, useLocation } from "react-router-dom";

// Floating "Ask" button on every page. On Account 360 it pre-focuses that account.
export function AskLauncher() {
  const loc = useLocation();
  if (loc.pathname.startsWith("/assistant")) return null;
  const m = loc.pathname.match(/^\/account\/(.+)$/);
  const to = m ? `/assistant?account=${m[1]}` : "/assistant";
  return (
    <Link
      to={to}
      className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-slate-800"
      title="Ask the assistant"
    >
      <span aria-hidden>✦</span> Ask
    </Link>
  );
}
