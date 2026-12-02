import { useEffect, useMemo, useState } from "react";
import { useData } from "../store";
import { Card, PageHeader, SectionTitle, TableSection } from "../components/ui";
import { StackedBars } from "../components/charts";
import { monthLabel } from "../lib/format";
import { useAuth } from "../auth";
import { AUTH_ENABLED, authHeaders } from "../lib/supabase";

const RUNS_PER_PAGE = 10;
const EVENTS_PER_PAGE = 20;
const AI_BACKEND = "";

const MODEL_LABEL: Record<string, string> = { "demo-model": "Demo model" };
const MODEL_ORDER = ["demo-model"];

interface UserUsage {
  email: string;
  models: Record<string, { input: number; output: number; cost: number; calls: number }>;
  total_cost: number;
  total_calls: number;
}
interface AuthEvent {
  email: string;
  type: string;
  ip: string | null;
  created_at: string;
}

export function Admin() {
  const meta = useData((s) => s.meta);
  const accounts = useData((s) => s.accounts);
  const runs = useData((s) => s.runs);
  const digest = useData((s) => s.digest);
  const insightsMeta = useData((s) => s.insightsMeta);
  const { role } = useAuth();
  const isAdmin = !AUTH_ENABLED || role === "admin";

  // Per-user usage + login/logout logs (admin-only; from Supabase via the backend).
  const [usage, setUsage] = useState<UserUsage[]>([]);
  const [events, setEvents] = useState<AuthEvent[]>([]);
  const [eventPage, setEventPage] = useState(0);
  useEffect(() => {
    if (!isAdmin || !AUTH_ENABLED) return;
    void (async () => {
      const h = await authHeaders();
      try {
        const [u, a] = await Promise.all([fetch(`${AI_BACKEND}/admin/usage`, { headers: h }), fetch(`${AI_BACKEND}/admin/activity`, { headers: h })]);
        if (u.ok) setUsage((await u.json()).users ?? []);
        if (a.ok) setEvents((await a.json()).events ?? []);
      } catch {
        /* leave empty */
      }
    })();
  }, [isAdmin]);

  const tierCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const a of accounts) c[a.scale_tier] = (c[a.scale_tier] ?? 0) + 1;
    return c;
  }, [accounts]);

  // Run-log charts: tokens per run (chronological) + est. cost aggregated by kind.
  const tokensByRun = useMemo(
    () => runs.slice(-12).map((r, i) => ({ run: `#${runs.length - Math.min(runs.length, 12) + i + 1}`, tokens: r.est_tokens.input + r.est_tokens.output })),
    [runs],
  );
  const costByKind = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of runs) c[r.kind] = (c[r.kind] ?? 0) + r.est_cost_usd;
    return Object.entries(c).map(([kind, cost]) => ({ kind, cost: Math.round(cost * 1000) / 1000 }));
  }, [runs]);
  // Cost & tokens rolled up by model — Haiku / Sonnet / Opus are priced differently, so this is
  // where the spend per model is visible. Runs with no API model (rule-text / context-score) are skipped.
  const byModel = useMemo(() => {
    const m: Record<string, { input: number; output: number; cost: number; runs: number }> = {};
    for (const r of runs) {
      if (!r.model) continue;
      (m[r.model] ??= { input: 0, output: 0, cost: 0, runs: 0 });
      m[r.model].input += r.est_tokens.input;
      m[r.model].output += r.est_tokens.output;
      m[r.model].cost += r.est_cost_usd;
      m[r.model].runs += 1;
    }
    return Object.entries(m).map(([model, v]) => ({ model, ...v })).sort((a, b) => b.cost - a.cost);
  }, [runs]);
  const totalCost = useMemo(() => runs.reduce((s, r) => s + r.est_cost_usd, 0), [runs]);

  // Run log: runs.json is already newest-first (appendRun unshifts), so DON'T reverse — page 1 = newest.
  // Filters by kind + model.
  const [runPage, setRunPage] = useState(0);
  const [runKind, setRunKind] = useState("");
  const [runModel, setRunModel] = useState("");
  const runKinds = useMemo(() => [...new Set(runs.map((r) => r.kind))].sort(), [runs]);
  const runModels = useMemo(() => [...new Set(runs.map((r) => r.model).filter(Boolean) as string[])].sort(), [runs]);
  const runsSorted = useMemo(
    () => runs.filter((r) => (!runKind || r.kind === runKind) && (!runModel || r.model === runModel)),
    [runs, runKind, runModel],
  );
  const pageCount = Math.max(1, Math.ceil(runsSorted.length / RUNS_PER_PAGE));
  const page = Math.min(runPage, pageCount - 1);
  const pageRuns = runsSorted.slice(page * RUNS_PER_PAGE, page * RUNS_PER_PAGE + RUNS_PER_PAGE);

  // Login activity filters by user + event type.
  const [evtUser, setEvtUser] = useState("");
  const [evtType, setEvtType] = useState("");
  const evtUsers = useMemo(() => [...new Set(events.map((e) => e.email))].sort(), [events]);
  const eventsFiltered = useMemo(
    () => events.filter((e) => (!evtUser || e.email === evtUser) && (!evtType || e.type === evtType)),
    [events, evtUser, evtType],
  );

  if (!meta) return null;

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title="Admin / Data" subtitle="Restricted area." />
        <Card>
          <p className="text-sm text-ink-mute">This dashboard is for admins only. Ask your admin if you need access.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Admin / Data" subtitle="Per-user usage, login activity, data freshness, scoring config, and the AI run log." />

      {AUTH_ENABLED && (
        <>
          <TableSection title="Usage by user" hint="tokens + estimated cost per model · who's using how much">
            <table className="w-full">
              <thead className="border-y border-slate-200 bg-slate-50">
                <tr>
                  <th className="th">User</th>
                  {MODEL_ORDER.map((m) => (
                    <th key={m} className="th text-right">{MODEL_LABEL[m]} (tok · $)</th>
                  ))}
                  <th className="th text-right">Total calls</th>
                  <th className="th text-right">Total cost</th>
                </tr>
              </thead>
              <tbody>
                {usage.length === 0 ? (
                  <tr><td className="td text-ink-mute" colSpan={6}>No usage recorded yet.</td></tr>
                ) : (
                  usage.map((u) => (
                    <tr key={u.email} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="td font-medium">{u.email}</td>
                      {MODEL_ORDER.map((m) => {
                        const a = u.models[m];
                        return (
                          <td key={m} className="td tabular-nums text-right text-xs">
                            {a ? `${((a.input + a.output) / 1000).toFixed(1)}k · $${a.cost < 1 ? a.cost.toFixed(3) : a.cost.toFixed(2)}` : "—"}
                          </td>
                        );
                      })}
                      <td className="td tabular-nums text-right">{u.total_calls}</td>
                      <td className="td tabular-nums text-right font-medium">${u.total_cost < 1 ? u.total_cost.toFixed(3) : u.total_cost.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableSection>

          <TableSection
            title="Login activity"
            hint="most recent sign-ins / sign-outs"
            actions={
              <div className="flex gap-2">
                <select className="input text-xs" value={evtUser} onChange={(e) => { setEvtUser(e.target.value); setEventPage(0); }}>
                  <option value="">All users</option>
                  {evtUsers.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
                <select className="input text-xs" value={evtType} onChange={(e) => { setEvtType(e.target.value); setEventPage(0); }}>
                  <option value="">All events</option>
                  <option value="login">login</option>
                  <option value="logout">logout</option>
                </select>
              </div>
            }
          >
            <table className="w-full">
              <thead className="border-y border-slate-200 bg-slate-50">
                <tr>
                  <th className="th">When</th>
                  <th className="th">User</th>
                  <th className="th">Event</th>
                  <th className="th">IP</th>
                </tr>
              </thead>
              <tbody>
                {eventsFiltered.length === 0 ? (
                  <tr><td className="td text-ink-mute" colSpan={4}>No login events match.</td></tr>
                ) : (
                  eventsFiltered.slice(eventPage * EVENTS_PER_PAGE, eventPage * EVENTS_PER_PAGE + EVENTS_PER_PAGE).map((e, i) => (
                    <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="td text-xs text-ink-mute">{new Date(e.created_at).toLocaleString()}</td>
                      <td className="td">{e.email}</td>
                      <td className="td"><span className={e.type === "login" ? "note-ok" : "text-ink-mute"}>{e.type}</span></td>
                      <td className="td text-xs text-ink-mute">{e.ip ?? "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {eventsFiltered.length > EVENTS_PER_PAGE && (
              <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-2 text-xs text-ink-mute">
                <span>{eventsFiltered.length} events · newest first</span>
                <div className="flex items-center gap-2">
                  <button className="btn btn-sm" disabled={eventPage === 0} onClick={() => setEventPage(eventPage - 1)}>← Prev</button>
                  <span className="tabular-nums">Page {eventPage + 1} of {Math.ceil(eventsFiltered.length / EVENTS_PER_PAGE)}</span>
                  <button className="btn btn-sm" disabled={eventPage >= Math.ceil(eventsFiltered.length / EVENTS_PER_PAGE) - 1} onClick={() => setEventPage(eventPage + 1)}>Next →</button>
                </div>
              </div>
            )}
          </TableSection>
        </>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <SectionTitle>Data freshness</SectionTitle>
          <dl className="space-y-1.5 text-sm">
            <Row k="Source CSV" v={meta.source_csv} />
            <Row k="Accounts" v={String(meta.n_accounts)} />
            <Row k="Generated at" v={new Date(meta.generated_at).toLocaleString()} />
            <Row k="Complete months" v={meta.complete_months.map(monthLabel).join(", ")} />
            <Row k="Partial months" v={meta.partial_months.map((m) => `${monthLabel(m)} (${meta.partial_labels[m]})`).join(", ")} />
          </dl>
          <div className="mt-3 rounded-lg bg-slate-50 p-2 text-xs text-ink-mute">
            Refresh: drop the next monthly CSV → <code className="rounded bg-white px-1">python etl/run.py</code> → the new
            month auto-flags partial until promoted in <code className="rounded bg-white px-1">etl/config/calendar.yaml</code>.
          </div>
        </Card>

        <Card>
          <SectionTitle>Scale tiers</SectionTitle>
          <dl className="space-y-1.5 text-sm">
            {["Enterprise", "Mid", "SMB", "Long-tail"].map((t) => (
              <Row key={t} k={t} v={String(tierCounts[t] ?? 0)} />
            ))}
          </dl>
          <p className="mt-3 text-xs text-ink-mute">
            Thresholds &amp; weights live in <code className="rounded bg-slate-100 px-1">etl/config/thresholds.yaml</code> — scores are
            computed by the deterministic engine, never in the browser.
          </p>
        </Card>
      </div>

      {meta.config && (
        <Card>
          <SectionTitle hint="read-only · from etl/config/thresholds.yaml">Scoring configuration</SectionTitle>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Scale tiers (max Booking/Tracking ≥)</div>
              <dl className="space-y-1 text-sm">
                {Object.entries(meta.config.scale_tiers).map(([t, v]) => <Row key={t} k={t} v={v.toLocaleString("en-IN")} />)}
              </dl>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Strategic play weights</div>
              <dl className="space-y-1 text-sm">
                {Object.entries(meta.config.weights.strategic).map(([k, v]) => <Row key={k} k={k} v={String(v)} />)}
                <Row k="nova_scaleup_ratio" v={String(meta.config.nova_scaleup_ratio)} />
              </dl>
              <p className="mt-2 text-[11px] leading-snug text-ink-mute">
                How many "points" each open opportunity adds to an account's Expansion Score. Bigger = matters more
                (Vantage/Nova = 1 jackpot, SmartAlloc = 0.9, follow-on modules/scale-up = 0.6). <em>nova_scaleup_ratio</em> isn't
                a weight — it's the rule that an account counts as "scale-up" when Nova covers under 5% of its NDR.
              </p>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Value bands (opportunity ≥)</div>
              <dl className="space-y-1 text-sm">
                {Object.entries(meta.config.value_bands).map(([k, v]) => <Row key={k} k={k} v={String(v)} />)}
              </dl>
              <p className="mt-2 text-[11px] leading-snug text-ink-mute">
                A T-shirt size for "how big is the prize." An account's opportunity value lands it in a band:
                ≥1.6 = Very-High, ≥1.0 = High, ≥0.45 = Med, else Low. (No invented dollars — just size at a glance.)
              </p>
            </div>
          </div>
          <p className="mt-3 rounded-lg bg-slate-50 p-2 text-xs text-ink-mute">
            To change scoring: edit <code className="rounded bg-white px-1">etl/config/thresholds.yaml</code> then run
            <code className="rounded bg-white px-1">make refresh</code> — the engine re-scores and republishes. The app never
            recomputes (determinism floor).
          </p>
        </Card>
      )}

      {digest && (
        <Card>
          <SectionTitle hint={`${digest.provenance}${digest.model ? " · " + digest.model : ""}`}>Portfolio digest</SectionTitle>
          <DigestBody text={digest.text} />
        </Card>
      )}

      {runs.length === 0 ? (
        <Card>
          <SectionTitle hint="Phase 3">AI generation run log</SectionTitle>
          <div className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-ink-mute">
            No AI runs recorded yet. In the full product, briefs are generated in batches (delta-only) and logged here. Without the AI
            layer, briefs fall back to deterministic rule-text — the platform works without it.
          </div>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <SectionTitle hint="input + output · last 12 runs">Tokens per run</SectionTitle>
              <StackedBars data={tokensByRun} xKey="run" keys={["tokens"]} colors={{ tokens: "#6366f1" }} height={200} showLegend={false} />
            </Card>
            <Card>
              <SectionTitle hint="estimated internal cost by run kind (USD)">Cost by kind</SectionTitle>
              <StackedBars data={costByKind} xKey="kind" keys={["cost"]} colors={{ cost: "#0891b2" }} height={200} showLegend={false} />
            </Card>
          </div>

          <TableSection title="Cost by model" hint={`actual token usage per model · total ≈ $${totalCost.toFixed(2)} across all logged runs`}>
            <table className="w-full">
              <thead className="border-y border-slate-200 bg-slate-50">
                <tr>
                  <th className="th">Model</th>
                  <th className="th text-right">Runs</th>
                  <th className="th text-right">Input tokens</th>
                  <th className="th text-right">Output tokens</th>
                  <th className="th text-right">Est. cost (USD)</th>
                </tr>
              </thead>
              <tbody>
                {byModel.length === 0 ? (
                  <tr><td className="td text-ink-mute" colSpan={5}>No API-backed runs yet (deterministic / fallback runs have no model cost).</td></tr>
                ) : (
                  byModel.map((m) => (
                    <tr key={m.model} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="td font-medium">{m.model}</td>
                      <td className="td tabular-nums text-right">{m.runs}</td>
                      <td className="td tabular-nums text-right">{m.input.toLocaleString()}</td>
                      <td className="td tabular-nums text-right">{m.output.toLocaleString()}</td>
                      <td className="td tabular-nums text-right">${m.cost.toFixed(m.cost < 1 ? 4 : 2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableSection>

          <TableSection
            title="AI generation run log"
            hint={insightsMeta ? `data month ${insightsMeta.data_month} · key ${insightsMeta.key_present ? "present" : "absent (fallback)"}` : "Phase 3"}
            actions={
              <div className="flex gap-2">
                <select className="input text-xs" value={runKind} onChange={(e) => { setRunKind(e.target.value); setRunPage(0); }}>
                  <option value="">All kinds</option>
                  {runKinds.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
                <select className="input text-xs" value={runModel} onChange={(e) => { setRunModel(e.target.value); setRunPage(0); }}>
                  <option value="">All models</option>
                  {runModels.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            }
          >
            <table className="w-full">
              <thead className="border-y border-slate-200 bg-slate-50">
                <tr>
                  <th className="th">When</th>
                  <th className="th">Kind</th>
                  <th className="th">Month</th>
                  <th className="th">Model</th>
                  <th className="th">Generated</th>
                  <th className="th">Cached</th>
                  <th className="th">Fallback</th>
                  <th className="th">Tokens</th>
                  <th className="th">Est. cost</th>
                  <th className="th">Failures</th>
                </tr>
              </thead>
              <tbody>
                {pageRuns.map((r, i) => (
                  <tr key={page * RUNS_PER_PAGE + i} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="td text-xs text-ink-mute">{new Date(r.finished_at).toLocaleString()}</td>
                    <td className="td">{r.kind}</td>
                    <td className="td">{r.month}</td>
                    <td className="td text-xs">{r.model ?? "—"}</td>
                    <td className="td tabular-nums">{r.n_generated}</td>
                    <td className="td tabular-nums">{r.n_cached}</td>
                    <td className="td tabular-nums">{r.n_fallback}</td>
                    <td className="td tabular-nums text-xs">{r.est_tokens.input + r.est_tokens.output}</td>
                    <td className="td tabular-nums text-xs">{r.est_cost_usd > 0 ? `$${r.est_cost_usd.toFixed(r.est_cost_usd < 1 ? 4 : 2)}` : "—"}</td>
                    <td className="td tabular-nums">{r.failures}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-2 text-xs text-ink-mute">
              <span>
                {runsSorted.length} run{runsSorted.length === 1 ? "" : "s"} · newest first
              </span>
              <div className="flex items-center gap-2">
                <button className="btn btn-sm" disabled={page === 0} onClick={() => setRunPage(page - 1)}>
                  ← Prev
                </button>
                <span className="tabular-nums">
                  Page {page + 1} of {pageCount}
                </span>
                <button className="btn btn-sm" disabled={page >= pageCount - 1} onClick={() => setRunPage(page + 1)}>
                  Next →
                </button>
              </div>
            </div>
          </TableSection>
        </>
      )}
    </div>
  );
}

// Renders the digest as clean prose. New digests are already prose; older cached ones were stored
// as a raw JSON insight blob (brief/plays/risks) — we parse and lay those out readably instead of
// dumping JSON into the page.
function DigestBody({ text }: { text: string }) {
  const t = text.trim();
  const looksJson = t.startsWith("{") || t.startsWith("```");
  if (looksJson) {
    try {
      const obj = JSON.parse(t.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim()) as {
        brief?: string;
        plays?: { name?: string; pitch?: string; benefit_basis?: string }[];
        risks?: string[];
      };
      const pretty = (s?: string) => (s ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      return (
        <div className="space-y-3 text-sm leading-relaxed text-ink-soft">
          {obj.brief && <p>{obj.brief}</p>}
          {obj.plays && obj.plays.length > 0 && (
            <div className="space-y-2">
              {obj.plays.map((p, i) => (
                <div key={i} className="rounded-lg border border-slate-200 p-2.5">
                  <div className="text-xs font-semibold text-ink">{pretty(p.name)}</div>
                  {p.pitch && <p className="mt-0.5">{p.pitch}</p>}
                  {p.benefit_basis && <p className="mt-0.5 text-xs text-ink-mute">{p.benefit_basis}</p>}
                </div>
              ))}
            </div>
          )}
          {obj.risks && obj.risks.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Watch-outs</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {obj.risks.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
          )}
        </div>
      );
    } catch {
      /* fall through to plain text */
    }
  }
  return <p className="text-sm leading-relaxed text-ink-soft">{text}</p>;
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-mute">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}
