import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useData } from "../store";
import { Card, PageHeader, ScoreBar, SectionTitle, Stat, TableSection, ValueBandPill } from "../components/ui";
import { Funnel, PenetrationDonut, StackedBars } from "../components/charts";
import { PRODUCTS, productAdopted, productOpen, productStats, strategicPlays, type Product } from "../lib/selectors";
import { BAND_ORDER, compactNum, keySignal, READINESS_ORDER, TIER_ORDER } from "../lib/format";
import { PRODUCT_COLOR, VALUE_BAND_HEX } from "../lib/theme";
import { PLAY_PRODUCT } from "../types";
import type { Account, Play } from "../types";

const COLOR = PRODUCT_COLOR;
const VALUE_FRAMING: Record<Product, string> = {
  Vantage: "Exception / SLA coverage gap — tracked shipments with no Control Tower to manage failures, RTO and quick-com.",
  SmartAlloc: "Carrier-cost framing — ML allocation on existing rule-based Recommendation volume (RTO%, SLA, EDD, conversion).",
  Nova: "BPO calls automatable from NDR volume — Nova resolves NDR <2 min, 24/7, ~30% BPO cost cut.",
};

interface Target {
  account: Account;
  play: Play;
  scaleup: boolean;
}

export function StrategicPlays() {
  const accounts = useData((s) => s.accounts);
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as Product) || "Vantage";
  const stats = useMemo(() => productStats(accounts), [accounts]);
  const stat = stats.find((s) => s.product === tab)!;

  const targets = useMemo<Target[]>(() => {
    const out: Target[] = [];
    for (const a of accounts) {
      if (!productOpen(a, tab)) continue;
      const play = strategicPlays(a).find((p) => PLAY_PRODUCT[p.id] === tab)!;
      out.push({ account: a, play, scaleup: play.id.includes("scaleup") || play.id.includes("module") });
    }
    return out.sort((x, y) => (y.play.play_score ?? 0) - (x.play.play_score ?? 0));
  }, [accounts, tab]);

  const fn = useMemo(() => {
    const adopted = accounts.filter((a) => productAdopted(a, tab)).length;
    const open = stat.whitespace;
    const ready = targets.filter((t) => t.account.scoring.readiness === "Ready-now").length;
    return [
      { stage: "All accounts", n: accounts.length },
      { stage: `${tab} adopted`, n: adopted },
      { stage: `${tab} whitespace`, n: open },
      { stage: "Ready-now targets", n: ready },
    ];
  }, [accounts, tab, stat, targets]);

  // Tab-level KPIs reflect ALL targets; the tables below are filterable.
  const readyNow = targets.filter((t) => t.account.scoring.readiness === "Ready-now").length;
  const avgScore = targets.length ? targets.reduce((s, t) => s + (t.play.play_score ?? 0), 0) / targets.length : 0;
  const totalScaleup = targets.filter((t) => t.scaleup).length;

  // Filters for the target tables.
  const [tf, setTf] = useState({ search: "", tier: "", readiness: "", band: "" });
  const filtered = useMemo(
    () =>
      targets.filter((t) => {
        const a = t.account;
        if (tf.search && !a.account.toLowerCase().includes(tf.search.toLowerCase())) return false;
        if (tf.tier && a.scale_tier !== tf.tier) return false;
        if (tf.readiness && a.scoring.readiness !== tf.readiness) return false;
        if (tf.band && a.scoring.value_band !== tf.band) return false;
        return true;
      }),
    [targets, tf],
  );
  const whitespaceTargets = filtered.filter((t) => !t.scaleup);
  const scaleupTargets = filtered.filter((t) => t.scaleup);

  // Open targets split by tier × value band (where the whitespace concentrates).
  const targetDist = useMemo(() => {
    return TIER_ORDER.map((tier) => {
      const row: Record<string, number | string> = { tier };
      for (const b of BAND_ORDER) row[b] = 0;
      for (const t of targets) if (t.account.scale_tier === tier) row[t.account.scoring.value_band] = (row[t.account.scoring.value_band] as number) + 1;
      return row;
    });
  }, [targets]);

  return (
    <div className="space-y-6">
      <PageHeader title="Strategic Plays" subtitle="The three headline bets, front and centre." />

      <div className="flex gap-2">
        {PRODUCTS.map((p) => (
          <button
            key={p}
            onClick={() => setParams({ tab: p })}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === p ? "text-white" : "bg-white text-ink-soft hover:bg-slate-100"}`}
            style={tab === p ? { background: COLOR[p] } : {}}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex items-center gap-4">
          <PenetrationDonut pct={stat.penetrationPct} color={COLOR[tab]} label="adopted" />
          <div>
            <div className="text-2xl font-semibold tabular-nums">{stat.whitespace}</div>
            <div className="text-xs text-ink-mute">open {tab} whitespace accounts</div>
            <div className="mt-1 text-xs text-ink-mute">{stat.adopted} already adopted</div>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <SectionTitle>Why now — value framing</SectionTitle>
          <p className="text-sm text-ink-soft">{VALUE_FRAMING[tab]}</p>
          <div className="mt-3"><Funnel stages={fn} /></div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label={`${tab} whitespace`} value={stat.whitespace} sub="open targets" />
        <Stat label="Ready-now" value={readyNow} sub="prioritized" />
        <Stat label="Avg score" value={avgScore.toFixed(1)} sub="across targets" />
        <Stat label="Scale-up" value={totalScaleup} sub="already landed" />
      </div>

      <Card>
        <SectionTitle hint="open targets by tier × value band — where the whitespace concentrates">Where the {tab} whitespace is</SectionTitle>
        {targets.length ? (
          <StackedBars data={targetDist} xKey="tier" keys={BAND_ORDER} colors={VALUE_BAND_HEX as unknown as Record<string, string>} height={220} />
        ) : (
          <p className="text-sm text-ink-mute">No open {tab} targets — every account has adopted or has no signal.</p>
        )}
      </Card>

      {/* Filters for the target tables */}
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input className="input w-48" placeholder="Search account…" value={tf.search} onChange={(e) => setTf((f) => ({ ...f, search: e.target.value }))} />
        <select className="input" value={tf.tier} onChange={(e) => setTf((f) => ({ ...f, tier: e.target.value }))}>
          <option value="">All tiers</option>
          {TIER_ORDER.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select className="input" value={tf.readiness} onChange={(e) => setTf((f) => ({ ...f, readiness: e.target.value }))}>
          <option value="">All readiness</option>
          {READINESS_ORDER.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <select className="input" value={tf.band} onChange={(e) => setTf((f) => ({ ...f, band: e.target.value }))}>
          <option value="">All value bands</option>
          {BAND_ORDER.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        {(tf.search || tf.tier || tf.readiness || tf.band) && (
          <button className="btn btn-ghost btn-sm" onClick={() => setTf({ search: "", tier: "", readiness: "", band: "" })}>
            Clear
          </button>
        )}
        <span className="ml-auto text-xs text-ink-mute">{filtered.length} of {targets.length} targets</span>
      </div>

      <TargetTable title={`${tab} whitespace targets`} hint="cold — not yet adopted" targets={whitespaceTargets} color={COLOR[tab]} />
      {scaleupTargets.length > 0 && (
        <TargetTable title={`${tab} scale-up / module expansion`} hint="already landed — expand" targets={scaleupTargets} color={COLOR[tab]} />
      )}
    </div>
  );
}

function TargetTable({ title, hint, targets, color }: { title: string; hint: string; targets: Target[]; color: string }) {
  return (
    <TableSection title={`${title} (${targets.length})`} hint={hint}>
      <table className="w-full">
        <thead className="border-y border-slate-200 bg-slate-50">
          <tr>
            <th className="th">Account</th>
            <th className="th">Tier</th>
            <th className="th">Score</th>
            <th className="th">Value</th>
            <th className="th">Key signal</th>
            <th className="th">Readiness</th>
          </tr>
        </thead>
        <tbody>
          {targets.slice(0, 60).map((t) => (
            <tr key={t.account.account} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="td">
                <Link to={`/account/${encodeURIComponent(t.account.account)}`} className="font-medium hover:underline">
                  {t.account.account}
                </Link>
              </td>
              <td className="td text-ink-soft">{t.account.scale_tier}</td>
              <td className="td"><ScoreBar score={t.play.play_score ?? 0} width={70} /></td>
              <td className="td"><ValueBandPill band={t.account.scoring.value_band} /></td>
              <td className="td text-xs" style={{ color }}>{keySignal(t.play.signal) || compactNum(0)}</td>
              <td className="td text-xs text-ink-soft">{t.account.scoring.readiness}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {targets.length > 60 && <div className="px-4 py-2 text-xs text-ink-mute">Showing top 60 of {targets.length}.</div>}
    </TableSection>
  );
}
