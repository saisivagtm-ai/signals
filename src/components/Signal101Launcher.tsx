import { Link, useLocation } from "react-router-dom";

// Floating "101" helper button on every page — one click to the product-training bot from anywhere.
// Bottom-left so it doesn't collide with the Ask button (bottom-right).
export function Signal101Launcher() {
  const loc = useLocation();
  if (loc.pathname.startsWith("/signal-101")) return null;
  return (
    <Link
      to="/signal-101"
      className="group fixed bottom-5 left-5 z-30 inline-flex items-center gap-2 rounded-full bg-indigo-600 px-2.5 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-indigo-700"
      title="Got a doubt? Ask Signal 101"
    >
      <span className="grid h-6 w-6 place-items-center rounded-full bg-white/20 text-xs font-bold">101</span>
      <span className="hidden whitespace-nowrap pr-1 group-hover:inline">Got a doubt? Ask here</span>
    </Link>
  );
}
