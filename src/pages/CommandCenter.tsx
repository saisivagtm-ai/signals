import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useData, dealAccountsByPlay, resolveWhitespaceStatus, productStatusKey, useInProgressMap, useOwnerMap, PICK_OWNERS } from "../store";
import { Card, NatureChip, PageHeader, PlayBadge, ScoreBar, ScorePill, SectionTitle, SentimentBandPill, ValueBandPill, WhitespaceStatusPill } from "../components/ui";
import { strategicMovers } from "../lib/selectors";
import { keySignal } from "../lib/format";
import { PRODUCT_COLOR } from "../lib/theme";
import { PLAY_PRODUCT, type Account, type PipelineDeal, type PlayKey } from "../types";

const PLAYS: PlayKey[] = ["SmartAlloc", "Nova", "Vantage"];

// ── helpers ──────────────────────────────────────────────────────────────────
function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "—" : new Date(t).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });
}
function daysAgo(iso: string | null): string {
  if (!iso) return "no activity";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "no activity";
  const d = Math.round((Date.now() - t) / 86_400_000);
  return d <= 0 ? "today" : d === 1 ? "1d ago" : d < 60 ? `${d}d ago` : `${Math.round(d / 30)}mo ago`;
}
function amountLabel(d: PipelineDeal): string {
  if (d.amount == null) return "—";
  return `${d.currency ? d.currency + " " : ""}${d.amount.toLocaleString("en-IN")}`;
}
// per-call sentiment label (positive/neutral/negative/mixed) → Sentiment band pill label
const SENT_LABEL: Record<string, string> = { positive: "Positive", neutral: "Neutral", negative: "Negative", mixed: "Neutral" };
// Sentiment band → sortable rank (best → worst).
const SENT_RANK: Record<string, number> = { Positive: 3, Neutral: 2, Negative: 1, "No signal": 0 };
const STATUS_RANK: Record<string, number> = { "Open whitespace": 0, "In progress": 1, "Deal created": 2 };

// ── plain-table sort (§1/§2 aren't TanStack tables) ───────────────────────────
type SortDir = "asc" | "desc";
interface Sort {
  key: string;
  dir: SortDir;
}
function cmpVal(a: number | string, b: number | string, dir: SortDir): number {
  const r = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b));
  return dir === "asc" ? r : -r;
}
function SortHeader({ label, sortKey, sort, setSort, align = "left" }: { label: string; sortKey: string; sort: Sort; setSort: (s: Sort) => void; align?: "left" | "right" }) {
  const active = sort.key === sortKey;
  return (
    <th
      className={`th cursor-pointer select-none ${align === "right" ? "text-right" : ""}`}
      onClick={() => setSort(active ? { key: sortKey, dir: sort.dir === "asc" ? "desc" : "asc" } : { key: sortKey, dir: "desc" })}
    >
      {label}
      {active ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}
    </th>
  );
}
const INSIGHT_TONE: Record<string, string> = {
  bad: "text-rose-700 bg-rose-50",
  ok: "text-emerald-700 bg-emerald-50",
  warn: "text-amber-700 bg-amber-50",
  neutral: "text-ink-soft bg-slate-50",
};

function Insight({ label, tone, items }: { label: string; tone: "bad" | "ok" | "warn" | "neutral"; items: string[] }) {
  return (
    <div className={`rounded-md px-2 py-1.5 text-xs ${INSIGHT_TONE[tone]}`}>
      <div className="text-[10px] font-semibold uppercase tracking-wide opacity-70">{label}</div>
      <ul className="mt-0.5 space-y-0.5">
        {items.slice(0, 4).map((t, i) => (
          <li key={i} className="leading-snug">{t}</li>
        ))}
      </ul>
    </div>
  );
}

// ── §1 deal detail drawer ──────────────────────────────────────────────────────
function DealDrawer({ deal, onClose }: { deal: PipelineDeal | null; onClose: () => void }) {
  if (!deal) return null;
  const f = deal.convFactors;
  const nudge = (n: number) => (n === 0 ? "0" : `${n > 0 ? "+" : ""}${Math.round(n * 100)}`);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-lg font-semibold">{deal.name}</div>
            <div className="text-sm text-ink-mute">{deal.company}</div>
          </div>
          <button onClick={onClose} className="btn btn-sm">Close ✕</button>
        </div>

        {deal.summary && (
          <div className="mt-3 rounded-lg bg-slate-50 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Where it stands</div>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{deal.summary}</p>
          </div>
        )}

        {deal.activitySummary && (
          <div className="mt-3 rounded-lg border border-slate-200 p-3">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Recent activity</span>
              <span className="rounded-full bg-slate-100 px-2 text-[10px] text-ink-mute">{deal.activityCount} emails · notes · meetings</span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{deal.activitySummary}</p>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div><div className="text-xs text-ink-mute">Stage</div><div className="font-medium">{deal.stage}</div></div>
          <div><div className="text-xs text-ink-mute">Value</div><div className="font-medium tabular-nums">{amountLabel(deal)}</div></div>
          <div><div className="text-xs text-ink-mute">Owner</div><div className="font-medium">{deal.owner ?? "—"}</div></div>
          <div><div className="text-xs text-ink-mute">Expected close</div><div className="font-medium">{fmtDate(deal.closeDate)}</div></div>
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Conversion probability</span>
            <span className="text-lg font-semibold tabular-nums">{deal.convProbability}%</span>
          </div>
          <ScoreBar score={deal.convProbability} width={220} showValue={false} />
          <div className="mt-2 text-[11px] text-ink-mute">
            base {deal.stage} ({Math.round(f.stage * 100)}%) · sentiment {nudge(f.sentiment)} · stakeholder {nudge(f.stakeholder)} · recency {nudge(f.recency)} · age {nudge(f.age)}
          </div>
          <div className="mt-0.5 text-[10px] text-ink-mute">Base = this deal's HubSpot stage win-probability; nudges are in percentage points.</div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-sm">
          <SentimentBandPill band={deal.sentiment} />
          {deal.sentimentRationale && <span className="text-xs italic text-ink-mute">"{deal.sentimentRationale}"</span>}
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Stakeholder intelligence</span>
            <span className="flex items-center gap-1.5 text-xs text-ink-mute">avg <ScorePill score={deal.stakeholderScore} /></span>
          </div>
          {deal.contacts.length === 0 && (
            <p className="mt-2 text-sm text-ink-mute">No HubSpot contacts associated with this deal yet — stakeholder scoring needs at least one contact.</p>
          )}
          {deal.prioritize && (
            <div className="mt-2 rounded-md bg-indigo-50 px-2.5 py-1.5 text-xs text-indigo-900">
              <span className="font-semibold">▶ Prioritize: {deal.prioritize.name}</span>
              <span className="ml-1.5 rounded-full bg-white/70 px-1.5 py-0.5 font-medium">{deal.prioritize.reason}</span>
            </div>
          )}
          <ul className="mt-2 space-y-2">
            {deal.contacts
              .slice()
              .sort((a, b) => b.natureScore - a.natureScore)
              .map((c, i) => (
                <li key={i} className="border-t border-slate-100 pt-2.5 first:border-0 first:pt-0">
                  <div className="flex items-center gap-2">
                    {c.hubspotUrl ? (
                      <a href={c.hubspotUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-ink hover:underline">{c.name}</a>
                    ) : (
                      <span className="text-sm font-medium">{c.name}</span>
                    )}
                    <span className="text-[11px] text-ink-mute">{c.positionLabel}</span>
                    <NatureChip nature={c.nature} />
                    <span className="ml-auto flex items-center gap-1.5">
                      {c.hasContext && <span className="text-[10px] uppercase tracking-wide text-ink-mute">{c.confidence} conf</span>}
                      <ScorePill score={c.natureScore} />
                    </span>
                  </div>
                  {c.title && <div className="text-[11px] text-ink-mute">{c.title}</div>}
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">{c.analysis}</p>
                  {c.evidence.length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {c.evidence.map((e, j) => (
                        <li key={j} className="rounded-md bg-slate-50 px-2 py-1 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-white px-1 py-0.5 text-[9px] font-medium uppercase tracking-wide text-ink-mute">{e.source}</span>
                            <span className="font-medium text-ink-soft">{e.point}</span>
                          </div>
                          {e.quote && <p className="mt-0.5 italic text-ink-mute">"{e.quote}"</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
          </ul>
        </div>

        <div className="mt-5">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Insights from calls</span>
            <span className="rounded-full bg-slate-100 px-2 text-[11px] text-ink-mute">{deal.calls.length}</span>
          </div>
          {deal.calls.length === 0 ? (
            <p className="mt-1 text-sm text-ink-mute">No call transcripts linked to this account yet.</p>
          ) : (
            <ul className="mt-2 space-y-2.5">
              {deal.calls.map((c) => (
                <li key={c.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-ink-soft">{c.call_type}</span>
                    <span className="font-medium">{c.title}</span>
                    <span className="text-ink-mute">· {fmtDate(c.date)}</span>
                    <span className="ml-auto"><SentimentBandPill band={SENT_LABEL[c.sentiment] ?? "Neutral"} /></span>
                  </div>
                  {c.summary && <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{c.summary}</p>}
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {c.objections.length > 0 && (
                      <Insight label="Objections" tone="bad" items={c.objections} />
                    )}
                    {c.next_steps.length > 0 && (
                      <Insight label="Next steps" tone="ok" items={c.next_steps} />
                    )}
                    {c.competitors.length > 0 && (
                      <Insight label="Competitors" tone="warn" items={c.competitors} />
                    )}
                    {c.outcome && <Insight label="Outcome" tone="neutral" items={[c.outcome]} />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {deal.hubspotUrl && <a href={deal.hubspotUrl} target="_blank" rel="noreferrer" className="btn mt-4 w-full justify-center">Open in HubSpot ↗</a>}
      </div>
    </div>
  );
}

// ── tab bar ─────────────────────────────────────────────────────────────────
function Tabs({ active, onChange, counts }: { active: PlayKey; onChange: (p: PlayKey) => void; counts: Record<string, number> }) {
  return (
    <div className="mb-3 flex gap-1.5">
      {PLAYS.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          className={`rounded-lg px-3 py-1 text-sm font-medium ${active === p ? "text-white" : "bg-slate-100 text-ink-soft hover:bg-slate-200"}`}
          style={active === p ? { background: PRODUCT_COLOR[p] } : undefined}
        >
          {p} <span className="opacity-70">({counts[p] ?? 0})</span>
        </button>
      ))}
    </div>
  );
}

// §4 Picked Whitespaces splits SmartAlloc/Nova/Vantage plus a 4th "Others" bucket for picked secondary plays.
type PickedTab = PlayKey | "Others";
const PICKED_TABS: PickedTab[] = ["SmartAlloc", "Nova", "Vantage", "Others"];
const OTHERS_COLOR = "#64748b"; // slate-500 — secondary plays have no dedicated product color
function PickedTabs({ active, onChange, counts }: { active: PickedTab; onChange: (p: PickedTab) => void; counts: Record<PickedTab, number> }) {
  return (
    <div className="mb-3 flex gap-1.5">
      {PICKED_TABS.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          className={`rounded-lg px-3 py-1 text-sm font-medium ${active === p ? "text-white" : "bg-slate-100 text-ink-soft hover:bg-slate-200"}`}
          style={active === p ? { background: p === "Others" ? OTHERS_COLOR : PRODUCT_COLOR[p] } : undefined}
        >
          {p} <span className="opacity-70">({counts[p] ?? 0})</span>
        </button>
      ))}
    </div>
  );
}

export function CommandCenter() {
  const accounts = useData((s) => s.accounts);
  const meta = useData((s) => s.meta);
  const dealsByPlay = useData((s) => s.dealsByPlay);
  const picks = useData((s) => s.picks);
  const inProgressByKey = useInProgressMap();
  const pickOwnerByKey = useOwnerMap();
  const pickWhitespace = useData((s) => s.pickWhitespace);
  const unpickWhitespace = useData((s) => s.unpickWhitespace);
  const dealAccounts = useMemo(() => dealAccountsByPlay(dealsByPlay), [dealsByPlay]);

  const [dealTab, setDealTab] = useState<PlayKey>("SmartAlloc");
  const [wsTab, setWsTab] = useState<PlayKey>("SmartAlloc");
  const [openDeal, setOpenDeal] = useState<PipelineDeal | null>(null);
  const [openMover, setOpenMover] = useState<string | null>(null);
  const [dealSort, setDealSort] = useState<Sort>({ key: "conv", dir: "desc" });
  const [wsSort, setWsSort] = useState<Sort>({ key: "ws", dir: "desc" });

  const dealCounts = useMemo(() => ({ SmartAlloc: dealsByPlay.SmartAlloc?.length ?? 0, Nova: dealsByPlay.Nova?.length ?? 0, Vantage: dealsByPlay.Vantage?.length ?? 0 }), [dealsByPlay]);

  // §2 whitespace rows per product (top 10 by per-play whitespace_score).
  const whitespaceByPlay = useMemo(() => {
    const rows: Record<PlayKey, { account: Account; ws: number; signal: Record<string, unknown>; churned: boolean }[]> = { SmartAlloc: [], Nova: [], Vantage: [] };
    for (const a of accounts) {
      const churned = Boolean(a.company_churned);
      for (const p of a.scoring.plays) {
        if (p.kind !== "strategic") continue;
        const product = PLAY_PRODUCT[p.id];
        if (!product) continue;
        rows[product].push({ account: a, ws: p.whitespace_score ?? 0, signal: p.signal, churned });
      }
    }
    for (const p of PLAYS) rows[p] = rows[p].sort((x, y) => y.ws - x.ws).slice(0, 10);
    return rows;
  }, [accounts]);
  const wsCounts = useMemo(() => {
    const c: Record<string, number> = { SmartAlloc: 0, Nova: 0, Vantage: 0 };
    for (const a of accounts) for (const p of a.scoring.plays) if (p.kind === "strategic" && PLAY_PRODUCT[p.id]) c[PLAY_PRODUCT[p.id]]++;
    return c;
  }, [accounts]);

  // §4 all currently-picked ("In progress") whitespace across every play (strategic AND secondary)
  // — ranked by whitespace score, grouped SmartAlloc / Nova / Vantage / Others (secondary plays).
  const [pickedTab, setPickedTab] = useState<PickedTab>("SmartAlloc");
  const pickedRows = useMemo(() => {
    const rows: { account: Account; playId: string; pickKey: string; category: PickedTab; ws: number; signal: Record<string, unknown>; owner: string; createdAt: string }[] = [];
    for (const a of accounts) {
      for (const p of a.scoring.plays) {
        const key = PLAY_PRODUCT[p.id] ?? p.id;
        if (resolveWhitespaceStatus(a.account, key, dealAccounts, inProgressByKey) !== "In progress") continue;
        const k = productStatusKey(a.account, key);
        const category: PickedTab = key === "SmartAlloc" || key === "Nova" || key === "Vantage" ? key : "Others";
        rows.push({ account: a, playId: p.id, pickKey: key, category, ws: p.whitespace_score ?? 0, signal: p.signal, owner: pickOwnerByKey[k] ?? "", createdAt: picks[k]?.createdAt ?? "" });
      }
    }
    return rows.sort((x, y) => y.ws - x.ws);
  }, [accounts, dealAccounts, inProgressByKey, picks, pickOwnerByKey]);
  const pickedCounts = useMemo(() => {
    const c: Record<PickedTab, number> = { SmartAlloc: 0, Nova: 0, Vantage: 0, Others: 0 };
    for (const r of pickedRows) c[r.category]++;
    return c;
  }, [pickedRows]);
  const shownPickedRows = useMemo(() => pickedRows.filter((r) => r.category === pickedTab), [pickedRows, pickedTab]);

  // §3 movers — split by play (SmartAlloc / Nova / Vantage).
  const movers = useMemo(() => strategicMovers(accounts, meta?.complete_months ?? []), [accounts, meta]);
  // New deals added this month (createDate within 31 days), grouped by play.
  const newDealsByPlay = useMemo(() => {
    const cutoff = Date.now() - 31 * 86_400_000;
    const by: Record<PlayKey, PipelineDeal[]> = { SmartAlloc: [], Nova: [], Vantage: [] };
    for (const p of PLAYS) {
      by[p] = (dealsByPlay[p] ?? [])
        .filter((d) => {
          const t = d.createDate ? Date.parse(d.createDate) : NaN;
          return !Number.isNaN(t) && t >= cutoff;
        })
        .sort((a, b) => (b.createDate ?? "").localeCompare(a.createDate ?? ""));
    }
    return by;
  }, [dealsByPlay]);
  // Newly adopted this month per play (from strategicMovers.newlyActive), keyed by product.
  const newlyAdoptedByPlay = useMemo(() => {
    const by: Record<PlayKey, string[]> = { SmartAlloc: [], Nova: [], Vantage: [] };
    for (const m of movers) if (by[m.product as PlayKey]) by[m.product as PlayKey] = m.newlyActive;
    return by;
  }, [movers]);

  const deals = dealsByPlay[dealTab] ?? [];
  // §1: sort ALL open deals by the chosen column, then show the top 10.
  const sortedDeals = useMemo(() => {
    const val = (d: PipelineDeal): number | string => {
      switch (dealSort.key) {
        case "company": return d.company.toLowerCase();
        case "stage": return d.stage.toLowerCase();
        case "value": return d.amount ?? -1;
        case "sentiment": return SENT_RANK[d.sentiment] ?? -1;
        case "stakeholder": return d.stakeholderScore ?? -1;
        case "owner": return (d.owner ?? "").toLowerCase();
        case "activity": return d.lastActivity ? Date.parse(d.lastActivity) : 0;
        default: return d.convProbability;
      }
    };
    return [...deals].sort((a, b) => cmpVal(val(a), val(b), dealSort.dir)).slice(0, 10);
  }, [deals, dealSort]);

  const wsRows = whitespaceByPlay[wsTab];
  // §2: reorder the top-10 whitespace rows by the chosen column.
  const sortedWsRows = useMemo(() => {
    const val = (r: (typeof wsRows)[number]): number | string => {
      switch (wsSort.key) {
        case "account": return r.account.account.toLowerCase();
        case "tier": return r.account.scale_tier.toLowerCase();
        case "value": return r.account.scoring.value_band.toLowerCase();
        case "status": return STATUS_RANK[resolveWhitespaceStatus(r.account.account, wsTab, dealAccounts, inProgressByKey)];
        default: return r.ws;
      }
    };
    return [...wsRows].sort((a, b) => cmpVal(val(a), val(b), wsSort.dir));
  }, [wsRows, wsSort, wsTab, dealAccounts, inProgressByKey]);

  return (
    <div className="space-y-6">
      <PageHeader title="Command Center" subtitle="Live deal flow, open whitespace, and what moved — across SmartAlloc, Nova and Vantage." />

      {/* ── §1 Ongoing Deals ─────────────────────────────────────────── */}
      <Card>
        <SectionTitle hint="open HubSpot deals · ranked by conversion probability (stage · sentiment · stakeholder · recency · age)">
          Ongoing deals
        </SectionTitle>
        <Tabs active={dealTab} onChange={setDealTab} counts={dealCounts} />
        {deals.length === 0 ? (
          <p className="text-sm text-ink-mute">No open {dealTab} deals found (or the deals snapshot hasn't been generated yet — run <code className="rounded bg-slate-100 px-1">npm run batch:deals</code>).</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-y border-slate-200 bg-slate-50 text-left">
                <tr>
                  <SortHeader label="Deal / Company" sortKey="company" sort={dealSort} setSort={setDealSort} />
                  <SortHeader label="Stage" sortKey="stage" sort={dealSort} setSort={setDealSort} />
                  <SortHeader label="Value" sortKey="value" sort={dealSort} setSort={setDealSort} align="right" />
                  <SortHeader label="Sentiment" sortKey="sentiment" sort={dealSort} setSort={setDealSort} />
                  <SortHeader label="Conv. prob" sortKey="conv" sort={dealSort} setSort={setDealSort} />
                  <SortHeader label="Stakeholder" sortKey="stakeholder" sort={dealSort} setSort={setDealSort} />
                  <SortHeader label="Owner" sortKey="owner" sort={dealSort} setSort={setDealSort} />
                  <SortHeader label="Last activity" sortKey="activity" sort={dealSort} setSort={setDealSort} />
                </tr>
              </thead>
              <tbody>
                {sortedDeals.map((d) => (
                  <tr key={d.id} className="cursor-pointer border-b border-slate-100 hover:bg-slate-50" onClick={() => setOpenDeal(d)}>
                    <td className="td"><div className="font-medium">{d.company}</div><div className="text-[11px] text-ink-mute">{d.name}</div></td>
                    <td className="td text-ink-soft">{d.stage}</td>
                    <td className="td text-right tabular-nums">{amountLabel(d)}</td>
                    <td className="td"><SentimentBandPill band={d.sentiment} /></td>
                    <td className="td"><ScoreBar score={d.convProbability} width={48} suffix="%" /></td>
                    <td className="td" title="Average stakeholder intelligence score — open the deal for the per-person breakdown"><ScorePill score={d.stakeholderScore} /></td>
                    <td className="td text-ink-soft">{d.owner ?? "—"}</td>
                    <td className="td text-xs text-ink-mute">{daysAgo(d.lastActivity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1.5 text-[11px] text-ink-mute">Showing top 10 of {deals.length} open {dealTab} deals · click a row for the full deal.</p>
          </div>
        )}
      </Card>

      {/* ── §2 White Spaces ──────────────────────────────────────────── */}
      <Card>
        <SectionTitle hint="accounts with the biggest OPEN opportunity for this play — ranked by whitespace score (volume-weighted)">
          White spaces
        </SectionTitle>
        <Tabs active={wsTab} onChange={setWsTab} counts={wsCounts} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-slate-200 bg-slate-50 text-left">
              <tr>
                <SortHeader label="Account" sortKey="account" sort={wsSort} setSort={setWsSort} />
                <SortHeader label="Tier" sortKey="tier" sort={wsSort} setSort={setWsSort} />
                <SortHeader label="Whitespace" sortKey="ws" sort={wsSort} setSort={setWsSort} />
                <th className="th">Key signal</th>
                <SortHeader label="Value" sortKey="value" sort={wsSort} setSort={setWsSort} />
                <SortHeader label="Status" sortKey="status" sort={wsSort} setSort={setWsSort} />
              </tr>
            </thead>
            <tbody>
              {sortedWsRows.map(({ account, ws, signal, churned }) => {
                const status = resolveWhitespaceStatus(account.account, wsTab, dealAccounts, inProgressByKey);
                return (
                  <tr key={account.account} className={`border-b border-slate-100 hover:bg-slate-50 ${churned ? "opacity-60" : ""}`}>
                    <td className="td font-medium"><Link to={`/account/${encodeURIComponent(account.account)}`} className="hover:underline">{account.account}</Link></td>
                    <td className="td text-ink-soft">{account.scale_tier}</td>
                    <td className="td"><ScoreBar score={ws} width={56} /></td>
                    <td className="td text-xs text-ink-mute">{keySignal(signal)}</td>
                    <td className="td"><ValueBandPill band={account.scoring.value_band} /></td>
                    <td className="td">
                      <div className="flex items-center gap-1.5">
                        <WhitespaceStatusPill status={status} />
                        {churned && <span className="pill bg-rose-100 text-rose-700 text-[10px]">churned</span>}
                        {status === "Deal created" ? null : status === "In progress" ? (
                          <>
                            <span className="text-[11px] text-ink-mute">{pickOwnerByKey[productStatusKey(account.account, wsTab)] || "—"}</span>
                            <button className="text-xs text-ink-mute hover:underline" title="Unmark in progress" onClick={() => unpickWhitespace(account.account, wsTab)}>↺</button>
                          </>
                        ) : (
                          <select
                            className="input py-0.5 text-xs"
                            value=""
                            title="Pick this whitespace and assign an owner"
                            onChange={(e) => e.target.value && pickWhitespace(account.account, wsTab, e.target.value)}
                          >
                            <option value="">+ pick</option>
                            {PICK_OWNERS.map((o) => <option key={o} value={o}>{o}</option>)}
                          </select>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-1.5 text-[11px] text-ink-mute">Top 10 of {wsCounts[wsTab]} accounts with open {wsTab} whitespace · click an account for its full 360.</p>
        </div>
      </Card>

      {/* ── §3 Movers this month ─────────────────────────────────────── */}
      <Card>
        <SectionTitle hint="what changed this month, per play — click a play's number to see the list">Movers this month</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <MoverGroup
            title="New deals added"
            keyPrefix="deals"
            byPlay={newDealsByPlay}
            openKey={openMover}
            setOpenKey={setOpenMover}
            render={(d, play) => (
              <button key={d.id} onClick={() => { setDealTab(play); setOpenDeal(d); }} className="block w-full truncate py-0.5 text-left hover:underline">
                {d.company} <span className="text-ink-mute">· {d.stage}</span>
              </button>
            )}
          />
          <MoverGroup
            title="Newly adopted (strategic)"
            keyPrefix="adopt"
            byPlay={newlyAdoptedByPlay}
            openKey={openMover}
            setOpenKey={setOpenMover}
            render={(acct) => (
              <Link key={acct} to={`/account/${encodeURIComponent(acct)}`} className="block truncate py-0.5 hover:underline">{acct}</Link>
            )}
          />
        </div>
      </Card>

      {/* ── §4 Picked Whitespaces ────────────────────────────────────── */}
      <Card>
        <SectionTitle hint="everything an AE/CSM has picked to pursue, across every play, that hasn't yet become a deal">
          Picked whitespaces
        </SectionTitle>
        <PickedTabs active={pickedTab} onChange={setPickedTab} counts={pickedCounts} />
        {shownPickedRows.length === 0 ? (
          <p className="text-sm text-ink-mute">No {pickedTab} whitespace currently picked — use + pick in White spaces above or an Account 360 page.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-y border-slate-200 bg-slate-50 text-left">
                <tr>
                  <th className="th">Account</th>
                  <th className="th">Play</th>
                  <th className="th">Whitespace</th>
                  <th className="th">Key signal</th>
                  <th className="th">Owner</th>
                  <th className="th">Picked on</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody>
                {shownPickedRows.map((r) => (
                  <tr key={`${r.account.account}::${r.pickKey}`} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="td font-medium"><Link to={`/account/${encodeURIComponent(r.account.account)}`} className="hover:underline">{r.account.account}</Link></td>
                    <td className="td"><PlayBadge id={r.playId} /></td>
                    <td className="td"><ScoreBar score={r.ws} width={56} /></td>
                    <td className="td text-xs text-ink-mute">{keySignal(r.signal)}</td>
                    <td className="td text-ink-soft">{r.owner || "—"}</td>
                    <td className="td text-xs text-ink-mute">{fmtDate(r.createdAt || null)}</td>
                    <td className="td">
                      <div className="flex items-center gap-1.5">
                        <WhitespaceStatusPill status="In progress" />
                        <button className="text-xs text-ink-mute hover:underline" title="Unmark in progress" onClick={() => unpickWhitespace(r.account.account, r.pickKey)}>↺</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1.5 text-[11px] text-ink-mute">{shownPickedRows.length} picked {pickedTab} whitespace{shownPickedRows.length === 1 ? "" : "s"} · click an account for its full 360.</p>
          </div>
        )}
      </Card>

      <DealDrawer deal={openDeal} onClose={() => setOpenDeal(null)} />
    </div>
  );
}

function MoverGroup<T>({ title, keyPrefix, byPlay, openKey, setOpenKey, render }: {
  title: string;
  keyPrefix: string;
  byPlay: Record<PlayKey, T[]>;
  openKey: string | null;
  setOpenKey: (k: string | null) => void;
  render: (item: T, play: PlayKey) => React.ReactNode;
}) {
  const total = PLAYS.reduce((s, p) => s + (byPlay[p]?.length ?? 0), 0);
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-ink-soft">{title}</span>
        <span className="text-xs text-ink-mute">{total} total</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {PLAYS.map((p) => {
          const items = byPlay[p] ?? [];
          const k = `${keyPrefix}:${p}`;
          const active = openKey === k;
          return (
            <button
              key={p}
              disabled={!items.length}
              onClick={() => setOpenKey(active ? null : k)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm ${active ? "text-white" : items.length ? "bg-slate-100 text-ink-soft hover:bg-slate-200" : "cursor-default bg-slate-50 text-ink-mute"}`}
              style={active ? { background: PRODUCT_COLOR[p] } : undefined}
            >
              {p} <span className="font-semibold tabular-nums">{items.length}</span>
            </button>
          );
        })}
      </div>
      {PLAYS.map((p) => {
        const k = `${keyPrefix}:${p}`;
        if (openKey !== k) return null;
        const items = byPlay[p] ?? [];
        return (
          <div key={k} className="mt-2 max-h-56 overflow-y-auto border-t border-slate-100 pt-2 text-xs">
            {items.length ? items.map((it) => render(it, p)) : <p className="text-ink-mute">Nothing this month.</p>}
          </div>
        );
      })}
    </div>
  );
}
