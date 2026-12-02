import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Momentum, Readiness, ValueBand } from "../types";
import { PLAY_LABEL, PLAY_PRODUCT } from "../types";
import { SENTIMENT_BAND_PILL, FEATURE_STATE, MOMENTUM_BADGE, READINESS_PILL, VALUE_BAND_PILL, STAKEHOLDER_NATURE, WHITESPACE_STATUS_PILL, type FeatureState } from "../lib/theme";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card p-4 ${className}`}>{children}</div>;
}

// Checkbox-list dropdown for filter bars — pick any number of options, not just one.
export function MultiSelect({
  label,
  options,
  selected,
  onChange,
  formatOption,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  formatOption?: (o: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function toggle(o: string) {
    onChange(selected.includes(o) ? selected.filter((s) => s !== o) : [...selected, o]);
  }

  const active = selected.length > 0;
  const buttonLabel =
    selected.length === 0 ? `All ${label}` : selected.length === 1 ? formatOption?.(selected[0]) ?? selected[0] : `${selected.length} ${label}`;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className={`input flex items-center gap-1.5 whitespace-nowrap ${active ? "border-indigo-400 bg-indigo-50 text-indigo-700" : ""}`}
        onClick={() => setOpen((o) => !o)}
      >
        {buttonLabel} <span className={active ? "text-indigo-400" : "text-ink-mute"}>▾</span>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 max-h-72 w-60 overflow-auto rounded-md border border-slate-200 bg-white p-1 shadow-lg">
          {selected.length > 0 && (
            <button type="button" className="mb-1 w-full rounded px-2 py-1 text-left text-xs text-ink-mute hover:bg-slate-100" onClick={() => onChange([])}>
              Clear ({selected.length})
            </button>
          )}
          {options.length === 0 && <div className="px-2 py-1 text-xs text-ink-mute">No options</div>}
          {options.map((o) => (
            <label key={o} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-100">
              <input type="checkbox" checked={selected.includes(o)} onChange={() => toggle(o)} />
              {formatOption?.(o) ?? o}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

// Copy-to-clipboard button. Pass `text` or a lazy `getText` (built on click for expensive content).
export function CopyButton({ text, getText, label = "Copy", className = "btn btn-sm" }: { text?: string; getText?: () => string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    const content = getText ? getText() : (text ?? "");
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      // Fallback for non-secure contexts.
      const ta = document.createElement("textarea");
      ta.value = content;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button type="button" className={className} onClick={copy} title="Copy to clipboard">
      {copied ? "✓ Copied" : `⧉ ${label}`}
    </button>
  );
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-mute">{children}</h2>
      {hint && <span className="shrink-0 text-xs text-ink-mute">{hint}</span>}
    </div>
  );
}

// Standard page header — one size/weight everywhere (was h1 text-xl on some pages, text-2xl on others).
export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-ink-mute">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

// Card whose body is a horizontally-scrollable table (replaces the repeated
// `Card p-0 → inner p-4 header → overflow-x-auto` pattern across pages).
export function TableSection({ title, hint, children, className = "", actions }: { title: ReactNode; hint?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <div className={`card p-0 ${className}`}>
      <div className="flex items-start justify-between gap-3 p-4 pb-2">
        <SectionTitle hint={hint}>{title}</SectionTitle>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function ValueBandPill({ band }: { band: ValueBand }) {
  return <span className={`pill ${VALUE_BAND_PILL[band]}`}>{band}</span>;
}

export function ReadinessPill({ r }: { r: Readiness }) {
  return <span className={`pill ${READINESS_PILL[r]}`}>{r}</span>;
}

export function MomentumChip({ m, label = true }: { m: Momentum; label?: boolean }) {
  const { cls, mark } = MOMENTUM_BADGE[m];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${cls}`}>
      <span>{mark}</span>
      {label && <span>{m}</span>}
    </span>
  );
}

// Feature adoption-state badge — matrix pills + legend dots now share one source (theme.FEATURE_STATE).
export function FeatureStateBadge({ state, dot = false }: { state: FeatureState; dot?: boolean }) {
  const s = FEATURE_STATE[state];
  if (dot) return <span className={`inline-block h-2.5 w-2.5 rounded-full ${s.dot}`} />;
  return <span className={`pill ${s.pill}`}>{s.label}</span>;
}

export function PlayBadge({ id }: { id: string }) {
  const product = PLAY_PRODUCT[id];
  const strategic = Boolean(product);
  const cls = !strategic
    ? "bg-slate-100 text-slate-600"
    : product === "Vantage"
      ? "bg-violet-100 text-violet-700"
      : product === "SmartAlloc"
        ? "bg-cyan-100 text-cyan-700"
        : "bg-rose-100 text-rose-700";
  return (
    <span className={`pill ${cls}`} title={PLAY_LABEL[id] ?? id}>
      {strategic && <span aria-hidden>★</span>}
      {PLAY_LABEL[id] ?? id}
    </span>
  );
}

export function SentimentBandPill({ band }: { band: string }) {
  return <span className={`pill ${SENTIMENT_BAND_PILL[band] ?? "bg-slate-100 text-slate-400"}`}>{band}</span>;
}

// Stakeholder nature chip (Champion … Detractor).
export function NatureChip({ nature }: { nature: string }) {
  const n = STAKEHOLDER_NATURE[nature] ?? STAKEHOLDER_NATURE.neutral;
  return <span className={`pill ${n.pill}`}>{n.label}</span>;
}

// Whitespace status pill (Open whitespace · In progress · Deal created).
export function WhitespaceStatusPill({ status }: { status: string }) {
  return <span className={`pill ${WHITESPACE_STATUS_PILL[status] ?? "bg-slate-100 text-slate-500"}`}>{status}</span>;
}

// Compact colored 0-100 score chip (stakeholder intelligence score in tables).
export function ScorePill({ score }: { score: number | null }) {
  if (score == null) return <span className="text-ink-mute">—</span>;
  const cls = score >= 66 ? "bg-emerald-100 text-emerald-700" : score >= 34 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700";
  return <span className={`pill tabular-nums ${cls}`}>{score}</span>;
}

// showValue=false → bar only (when the caller renders the number itself); suffix e.g. "%".
export function ScoreBar({ score, width = 120, suffix = "", showValue = true }: { score: number; width?: number; suffix?: string; showValue?: boolean }) {
  const color = score >= 85 ? "bg-indigo-500" : score >= 65 ? "bg-emerald-500" : score >= 45 ? "bg-amber-500" : "bg-slate-400";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 rounded-full bg-slate-200" style={{ width }}>
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      {showValue && <span className="text-right text-sm font-semibold tabular-nums">{score}{suffix}</span>}
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-ink-mute">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-ink-mute">{sub}</div>}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="card p-8 text-center text-sm text-ink-mute">{children}</div>;
}
