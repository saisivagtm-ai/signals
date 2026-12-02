// Single source of color truth. Charts need hex; pills/badges use Tailwind class pairs.
// Previously these were duplicated across CommandCenter / StrategicPlays / Account360 /
// Analytics / charts.tsx — keep them here only.
import type { Momentum, Readiness, ValueBand } from "../types";

export type Product = "Vantage" | "SmartAlloc" | "Nova";

// Strategic product accents (mirror tailwind.config: vantage/smartalloc/nova).
export const PRODUCT_COLOR: Record<Product, string> = {
  Vantage: "#7c3aed",
  SmartAlloc: "#0891b2",
  Nova: "#e11d48",
};

// Any play id → its product accent (secondary plays fall back to slate).
export const PLAY_COLOR: Record<string, string> = {
  vantage: PRODUCT_COLOR.Vantage,
  vantage_module: PRODUCT_COLOR.Vantage,
  smartalloc: PRODUCT_COLOR.SmartAlloc,
  nova: PRODUCT_COLOR.Nova,
  nova_scaleup: PRODUCT_COLOR.Nova,
};
export const playColor = (id: string): string => PLAY_COLOR[id] ?? "#64748b";

// Scale tiers — used by distribution / segment charts.
export const TIER_COLOR: Record<string, string> = {
  Enterprise: "#7c3aed",
  Mid: "#0891b2",
  SMB: "#10b981",
  "Long-tail": "#f59e0b",
};

// Chart-friendly hex for the categorical scales (pills below carry the same intent as classes).
export const READINESS_HEX: Record<Readiness, string> = {
  "Ready-now": "#10b981",
  Nurture: "#f59e0b",
  "Protect-first": "#e11d48",
};
export const VALUE_BAND_HEX: Record<ValueBand, string> = {
  "Very-High": "#6366f1",
  High: "#10b981",
  Med: "#f59e0b",
  Low: "#94a3b8",
};
export const MOMENTUM_HEX: Record<Momentum, string> = {
  Growing: "#10b981",
  Stable: "#94a3b8",
  Declining: "#e11d48",
  Dormant: "#cbd5e1",
};

// Score-decomposition segments (used by DecompositionBar) — hex so chart + legend match.
export const DECOMP: { key: string; label: string; color: string }[] = [
  { key: "base", label: "base", color: "#cbd5e1" },
  { key: "scale", label: "scale", color: "#38bdf8" },
  { key: "whitespace", label: "whitespace", color: "#6366f1" },
  { key: "secondary", label: "secondary", color: "#34d399" },
  { key: "momentum", label: "momentum", color: "#a3e635" },
];
export const RISK_HEX = "#e11d48";

// Feature adoption state — ONE source for both the matrix pills and the legend dots
// (previously the pills used 100/700 shades while the legend used 400/300 — inconsistent).
export type FeatureState = "used" | "growing" | "decaying" | "whitespace";
export const FEATURE_STATE: Record<FeatureState, { pill: string; dot: string; label: string }> = {
  used: { pill: "bg-cyan-100 text-cyan-700", dot: "bg-cyan-500", label: "Used" },
  growing: { pill: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500", label: "Growing" },
  decaying: { pill: "bg-amber-100 text-amber-700", dot: "bg-amber-500", label: "Decaying" },
  whitespace: { pill: "bg-slate-100 text-slate-400", dot: "bg-slate-300", label: "Whitespace" },
};

// Pill class pairs (semantic) — referenced by ui.tsx primitives.
export const VALUE_BAND_PILL: Record<ValueBand, string> = {
  "Very-High": "bg-indigo-100 text-indigo-700",
  High: "bg-emerald-100 text-emerald-700",
  Med: "bg-amber-100 text-amber-700",
  Low: "bg-slate-100 text-slate-500",
};
export const READINESS_PILL: Record<Readiness, string> = {
  "Ready-now": "bg-emerald-100 text-emerald-700",
  Nurture: "bg-amber-100 text-amber-700",
  "Protect-first": "bg-rose-100 text-rose-700",
};
// Sentiment Score bands (how the relationship feels).
export const SENTIMENT_BAND_PILL: Record<string, string> = {
  Positive: "bg-emerald-100 text-emerald-700",
  Neutral: "bg-amber-100 text-amber-700",
  Negative: "bg-rose-100 text-rose-700",
  "No signal": "bg-slate-100 text-slate-400",
};
export const SENTIMENT_BAND_HEX: Record<string, string> = {
  Positive: "#10b981",
  Neutral: "#f59e0b",
  Negative: "#f43f5e",
  "No signal": "#94a3b8",
};
// Stakeholder nature (disposition on a deal) — green→red across champion…detractor.
export const STAKEHOLDER_NATURE: Record<string, { pill: string; label: string }> = {
  champion: { pill: "bg-emerald-100 text-emerald-700", label: "Champion" },
  positive: { pill: "bg-teal-100 text-teal-700", label: "Positive" },
  neutral: { pill: "bg-slate-100 text-slate-500", label: "Neutral" },
  negative: { pill: "bg-amber-100 text-amber-700", label: "Negative" },
  detractor: { pill: "bg-rose-100 text-rose-700", label: "Detractor" },
};
// Whitespace status (does a deal exist for this account × play?).
export const WHITESPACE_STATUS_PILL: Record<string, string> = {
  "Open whitespace": "bg-slate-100 text-slate-500",
  "In progress": "bg-amber-100 text-amber-700",
  "Deal created": "bg-emerald-100 text-emerald-700",
};

export const MOMENTUM_BADGE: Record<Momentum, { cls: string; mark: string }> = {
  Growing: { cls: "text-emerald-600", mark: "▲" },
  Stable: { cls: "text-slate-500", mark: "▬" },
  Declining: { cls: "text-rose-600", mark: "▼" },
  Dormant: { cls: "text-slate-400", mark: "○" },
};

// Neutral grid/axis colors reused across charts.
export const AXIS = "#94a3b8";
export const GRID = "#e2e8f0";
