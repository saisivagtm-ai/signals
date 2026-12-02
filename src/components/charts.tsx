import {
  Bar,
  BarChart,
  Line,
  LineChart,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type { SeriesPoint } from "../types";
import { compactNum, monthLabel } from "../lib/format";
import { AXIS, DECOMP, GRID, RISK_HEX } from "../lib/theme";

// ---- Sparkline (complete months only) ---------------------------------------
export function Sparkline({ points, color = "#0891b2", width = 120, height = 30 }: { points: SeriesPoint[]; color?: string; width?: number; height?: number }) {
  const data = points.filter((p) => !p.partial).map((p) => ({ x: monthLabel(p.m), v: p.v }));
  if (data.length === 0) return <div style={{ width, height }} />;
  return (
    <ResponsiveContainer width={width} height={height}>
      <LineChart data={data} margin={{ top: 2, bottom: 2, left: 2, right: 2 }}>
        <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ---- Trend chart: complete solid, partial dashed + greyed -------------------
export function TrendChart({ points, color = "#0891b2", height = 200 }: { points: SeriesPoint[]; color?: string; height?: number }) {
  const lastCompleteIdx = points.map((p) => !p.partial).lastIndexOf(true);
  const data = points.map((p, i) => ({
    m: monthLabel(p.m),
    solid: p.partial ? null : p.v,
    // dashed series starts at the last complete point so the line connects
    dashed: p.partial || i === lastCompleteIdx ? p.v : null,
  }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="m" tick={{ fontSize: 11 }} stroke="#94a3b8" />
        <YAxis tickFormatter={compactNum} tick={{ fontSize: 11 }} stroke="#94a3b8" width={42} />
        <Tooltip formatter={(v: number) => compactNum(v)} />
        <Line type="monotone" dataKey="solid" stroke={color} strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} connectNulls />
        <Line type="monotone" dataKey="dashed" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 2 }} isAnimationActive={false} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ---- Score decomposition bar (why the score is what it is) -------------------
export function DecompositionBar({ d }: { d: Record<string, number> }) {
  const total = DECOMP.reduce((s, seg) => s + Math.max(0, d[seg.key] ?? 0), 0) || 1;
  const risk = Math.abs(d.risk_drag);
  return (
    <div>
      <div className="flex h-5 w-full overflow-hidden rounded-md bg-slate-100">
        {DECOMP.map((seg) => {
          const v = d[seg.key] ?? 0;
          return v > 0 ? (
            <div key={seg.key} style={{ width: `${(v / total) * 100}%`, background: seg.color }} title={`${seg.label}: +${v.toFixed(1)}`} />
          ) : null;
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-mute">
        {DECOMP.map((seg) => (
          <span key={seg.key} className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm" style={{ background: seg.color }} />
            <span className="font-medium text-ink-soft">{seg.label}</span> +{(d[seg.key] ?? 0).toFixed(1)}
          </span>
        ))}
        {risk > 0 && (
          <span className="inline-flex items-center gap-1" style={{ color: RISK_HEX }}>
            risk −{risk.toFixed(1)}
          </span>
        )}
      </div>
    </div>
  );
}

// ---- Horizontal funnel (custom) ---------------------------------------------
export function Funnel({ stages }: { stages: { stage: string; n: number }[] }) {
  const max = Math.max(...stages.map((s) => s.n), 1);
  return (
    <div className="space-y-2">
      {stages.map((s, i) => (
        <div key={s.stage} className="flex items-center gap-3">
          <div className="w-40 shrink-0 text-sm text-ink-soft">{s.stage}</div>
          <div className="h-7 flex-1 rounded-md bg-slate-100">
            <div
              className="flex h-7 items-center justify-end rounded-md bg-indigo-500/80 px-2 text-xs font-semibold text-white"
              style={{ width: `${Math.max((s.n / max) * 100, 6)}%` }}
            >
              {s.n}
            </div>
          </div>
          <div className="w-12 text-right text-xs text-ink-mute">{i === 0 ? "" : `${Math.round((s.n / stages[0].n) * 100)}%`}</div>
        </div>
      ))}
    </div>
  );
}

// ---- Penetration donut ------------------------------------------------------
export function PenetrationDonut({ pct, color, label }: { pct: number; color: string; label: string }) {
  const data = [
    { name: "adopted", value: pct },
    { name: "rest", value: 100 - pct },
  ];
  return (
    <div className="relative" style={{ width: 110, height: 110 }}>
      <ResponsiveContainer width={110} height={110}>
        <PieChart>
          <Pie data={data} dataKey="value" innerRadius={38} outerRadius={52} startAngle={90} endAngle={-270} stroke="none">
            <Cell fill={color} />
            <Cell fill="#e2e8f0" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-semibold tabular-nums">{pct.toFixed(0)}%</span>
        <span className="text-[10px] uppercase tracking-wide text-ink-mute">{label}</span>
      </div>
    </div>
  );
}

// ---- Bubble scatter: scale × whitespace, size = score ----------------------
export function BubbleScatter({ data }: { data: { x: number; y: number; z: number; name: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <ScatterChart margin={{ top: 10, right: 20, bottom: 24, left: 0 }}>
        <CartesianGrid stroke="#e2e8f0" />
        <XAxis type="number" dataKey="x" name="Scale (log)" tick={{ fontSize: 11 }} stroke="#94a3b8"
          label={{ value: "Account scale (log shipments)", position: "bottom", fontSize: 11, fill: "#94a3b8" }} />
        <YAxis type="number" dataKey="y" name="Whitespace" tick={{ fontSize: 11 }} stroke="#94a3b8"
          label={{ value: "Strategic whitespace", angle: -90, position: "insideLeft", fontSize: 11, fill: "#94a3b8" }} />
        <ZAxis type="number" dataKey="z" range={[40, 400]} name="Score" />
        <Tooltip cursor={{ strokeDasharray: "3 3" }} formatter={(v: number, n: string) => [v, n]}
          labelFormatter={() => ""} content={({ payload }) => {
            const p = payload?.[0]?.payload as { name: string; z: number } | undefined;
            return p ? <div className="card px-2 py-1 text-xs">{p.name} · score {p.z}</div> : null;
          }} />
        <Scatter data={data} fill="#6366f1" fillOpacity={0.5} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

// ---- Strategic-penetration MoM (multi-line; complete months only) ----------
export function PenetrationTrend({
  series,
  colors,
  height = 240,
}: {
  series: { name: string; points: { m: string; pct: number }[] }[];
  colors: Record<string, string>;
  height?: number;
}) {
  const months = series[0]?.points.map((p) => p.m) ?? [];
  const data = months.map((m, i) => {
    const row: Record<string, number | string> = { m: monthLabel(m) };
    for (const s of series) row[s.name] = Math.round((s.points[i]?.pct ?? 0) * 10) / 10;
    return row;
  });
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="m" tick={{ fontSize: 11 }} stroke="#94a3b8" />
        <YAxis tickFormatter={(v: number) => `${v}%`} tick={{ fontSize: 11 }} stroke="#94a3b8" width={42} />
        <Tooltip formatter={(v: number) => `${v}%`} />
        {series.map((s) => (
          <Line key={s.name} type="monotone" dataKey={s.name} stroke={colors[s.name] ?? "#6366f1"} strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

// ---- Heatmap cell color (0..100 pct) ---------------------------------------
export function heatColor(pct: number): string {
  // light -> deep indigo
  const t = Math.max(0, Math.min(1, pct / 100));
  const l = 96 - t * 56;
  return `hsl(243 75% ${l}%)`;
}

// ---- Stacked / grouped bars (distributions, by-tier breakdowns) ------------
export function StackedBars({
  data,
  xKey,
  keys,
  colors,
  height = 240,
  stacked = true,
  showLegend = true,
  pct = false,
}: {
  data: Record<string, number | string>[];
  xKey: string;
  keys: string[];
  colors: Record<string, string>;
  height?: number;
  stacked?: boolean;
  showLegend?: boolean;
  pct?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
        <XAxis dataKey={xKey} tick={{ fontSize: 11 }} stroke={AXIS} />
        <YAxis tickFormatter={(v: number) => (pct ? `${v}%` : compactNum(v))} tick={{ fontSize: 11 }} stroke={AXIS} width={38} allowDecimals={false} />
        <Tooltip formatter={(v: number) => (pct ? `${v}%` : compactNum(v))} />
        {showLegend && <Legend wrapperStyle={{ fontSize: 11 }} />}
        {keys.map((k, i) => (
          <Bar
            key={k}
            dataKey={k}
            stackId={stacked ? "a" : undefined}
            fill={colors[k] ?? "#6366f1"}
            radius={stacked ? (i === keys.length - 1 ? [3, 3, 0, 0] : 0) : [3, 3, 0, 0]}
            isAnimationActive={false}
            maxBarSize={48}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---- Compare bars: a value vs a benchmark (e.g. account vs tier average) ----
// Layout: label · bar (with a tier-average tick) · value + delta vs the benchmark.
export function CompareBars({
  rows,
}: {
  rows: { label: string; value: number; avg: number; fmt?: (n: number) => string }[];
}) {
  return (
    <div className="space-y-2.5">
      {rows.map((r) => {
        const max = Math.max(r.value, r.avg, 1);
        const fmt = r.fmt ?? compactNum;
        const delta = r.value - r.avg;
        const pctDelta = r.avg ? Math.round((delta / r.avg) * 100) : 0;
        const up = delta >= 0;
        return (
          <div key={r.label} className="flex items-center gap-3">
            <div className="w-28 shrink-0 truncate text-xs text-ink-soft" title={r.label}>
              {r.label}
            </div>
            <div className="relative h-2.5 flex-1 rounded-full bg-slate-100">
              <div className="absolute inset-y-0 rounded-full bg-indigo-500" style={{ width: `${Math.min((r.value / max) * 100, 100)}%` }} />
              <div className="absolute inset-y-[-3px] w-px bg-slate-400" style={{ left: `${Math.min((r.avg / max) * 100, 100)}%` }} title={`tier avg ${fmt(r.avg)}`} />
            </div>
            <div className="w-20 shrink-0 text-right text-xs tabular-nums">
              <span className="font-semibold text-ink">{fmt(r.value)}</span>
              <span className={up ? "ml-1 note-ok" : "ml-1 note-bad"}>
                {up ? "▲" : "▼"}
                {Math.abs(pctDelta)}%
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---- Multi-line trend over months (volumes; complete months only) ----------
export function MultiLineTrend({
  series,
  colors,
  height = 240,
  fmt = compactNum,
}: {
  series: { name: string; points: { m: string; v: number }[] }[];
  colors: Record<string, string>;
  height?: number;
  fmt?: (n: number) => string;
}) {
  const months = series[0]?.points.map((p) => p.m) ?? [];
  const data = months.map((m, i) => {
    const row: Record<string, number | string> = { m: monthLabel(m) };
    for (const s of series) row[s.name] = s.points[i]?.v ?? 0;
    return row;
  });
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
        <XAxis dataKey="m" tick={{ fontSize: 11 }} stroke={AXIS} />
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} stroke={AXIS} width={42} />
        <Tooltip formatter={(v: number) => fmt(v)} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {series.map((s) => (
          <Line key={s.name} type="monotone" dataKey={s.name} stroke={colors[s.name] ?? "#6366f1"} strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
