import { useMemo } from "react";
import { useData } from "../store";
import { Card, PageHeader, SectionTitle, TableSection } from "../components/ui";
import { heatColor, StackedBars } from "../components/charts";
import { featureAdoption, playFiringByTier, segmentRollups, valueBandByTier, type Product } from "../lib/selectors";
import { BAND_ORDER, TIER_ORDER } from "../lib/format";
import { VALUE_BAND_HEX } from "../lib/theme";
import type { Account } from "../types";

const STRAT_PRODUCTS: Product[] = ["Vantage", "SmartAlloc", "Nova"];

export function Segments() {
  const accounts = useData((s) => s.accounts);
  const sentimentScores = useData((s) => s.sentimentScores);
  // Avg sentiment per tier — over accounts that HAVE a sentiment signal (null scores skipped).
  const avgCtxByTier = useMemo(() => {
    const m: Record<string, { sum: number; n: number }> = {};
    for (const a of accounts) {
      const t = a.scale_tier;
      m[t] ??= { sum: 0, n: 0 };
      const s = sentimentScores[a.account]?.score;
      if (typeof s === "number") {
        m[t].sum += s;
        m[t].n += 1;
      }
    }
    return m;
  }, [accounts, sentimentScores]);
  const rollups = useMemo(() => segmentRollups(accounts), [accounts]);
  const bandDist = useMemo(() => valueBandByTier(accounts), [accounts]);
  const playMatrix = useMemo(() => playFiringByTier(accounts), [accounts]);

  // Segment × top-feature heatmap (penetration % per tier).
  const topFeatures = useMemo(() => featureAdoption(accounts).slice(0, 12), [accounts]);
  const byTier = useMemo(() => {
    const m: Record<string, Account[]> = {};
    for (const a of accounts) (m[a.scale_tier] ??= []).push(a);
    return m;
  }, [accounts]);
  function pen(tier: string, fkey: string): number {
    const grp = byTier[tier] ?? [];
    if (!grp.length) return 0;
    return (grp.filter((a) => a.features[fkey]?.adopted).length / grp.length) * 100;
  }

  const bandColors = VALUE_BAND_HEX as unknown as Record<string, string>;

  return (
    <div className="space-y-6">
      <PageHeader title="Segments & Cohorts" subtitle="How opportunity, value and adoption are distributed across scale tiers." />

      <Card>
        <SectionTitle hint="opportunity value band, per tier">Value band by tier</SectionTitle>
        <StackedBars data={bandDist} xKey="tier" keys={BAND_ORDER} colors={bandColors} height={240} />
      </Card>

      <TableSection title="Play firing by tier" hint="% of a tier's accounts with this play open — deeper = more whitespace">
        <table className="w-full">
          <thead className="border-y border-slate-200 bg-slate-50">
            <tr>
              <th className="th">Play</th>
              {playMatrix.tiers.map((t) => (
                <th key={t} className="th text-center">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {playMatrix.plays.map((p, pi) => (
              <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="td whitespace-nowrap font-medium">{p.label}</td>
                {playMatrix.tiers.map((t, ti) => {
                  const v = playMatrix.pct[ti][pi];
                  return (
                    <td key={t} className="td">
                      <div className="mx-auto grid h-8 w-20 place-items-center rounded-md text-xs font-semibold tabular-nums" style={{ background: heatColor(v), color: v > 45 ? "white" : "#334155" }}>
                        {v.toFixed(0)}%
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </TableSection>

      {/* Tier rollups */}
      <TableSection title="Tier rollups">
        <table className="w-full">
          <thead className="border-y border-slate-200 bg-slate-50">
            <tr>
              <th className="th">Tier</th>
              <th className="th">Accounts</th>
              <th className="th">Avg score</th>
              <th className="th">Avg sentiment</th>
              <th className="th">Ready-now</th>
              <th className="th">Whitespace</th>
              {STRAT_PRODUCTS.map((p) => (
                <th key={p} className="th">
                  {p} pen.
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rollups.map((r) => (
              <tr key={r.tier} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="td font-medium">{r.tier}</td>
                <td className="td tabular-nums">{r.n}</td>
                <td className="td tabular-nums">{r.avgScore.toFixed(1)}</td>
                <td className="td tabular-nums">{avgCtxByTier[r.tier]?.n ? (avgCtxByTier[r.tier].sum / avgCtxByTier[r.tier].n).toFixed(1) : "—"}</td>
                <td className="td tabular-nums">{r.readyNow}</td>
                <td className="td tabular-nums">{r.whitespacePct.toFixed(0)}%</td>
                <td className="td tabular-nums">{r.vantagePen.toFixed(0)}%</td>
                <td className="td tabular-nums">{r.smartallocPen.toFixed(0)}%</td>
                <td className="td tabular-nums">{r.novaPen.toFixed(0)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableSection>

      {/* Segment × product heatmap */}
      <Card>
        <SectionTitle hint="penetration % — deeper = higher adoption">Segment × product heatmap</SectionTitle>
        <div className="overflow-x-auto">
          <table className="border-separate" style={{ borderSpacing: 3 }}>
            <thead>
              <tr>
                <th className="th sticky left-0 bg-panel text-left">Feature</th>
                {TIER_ORDER.map((t) => (
                  <th key={t} className="th text-center">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {topFeatures.map((f) => (
                <tr key={f.key}>
                  <td className="td sticky left-0 bg-panel whitespace-nowrap font-medium">
                    {f.star && <span className="mr-1 text-amber-500">★</span>}
                    {f.name}
                  </td>
                  {TIER_ORDER.map((t) => {
                    const p = pen(t, f.key);
                    return (
                      <td key={t} className="td text-center">
                        <div className="grid h-9 w-20 place-items-center rounded-md text-xs font-semibold tabular-nums" style={{ background: heatColor(p), color: p > 45 ? "white" : "#334155" }}>
                          {p.toFixed(0)}%
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
