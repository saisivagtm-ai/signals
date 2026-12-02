import { useMemo } from "react";
import { useData } from "../store";
import { Card, PageHeader, SectionTitle, TableSection } from "../components/ui";
import { BubbleScatter, MultiLineTrend, PenetrationTrend, StackedBars, heatColor } from "../components/charts";
import { coAdoption, featureAdoption, monthlyPenetration, portfolioFeatureSeries, riskDistribution, strategicPlays, topVolumeFeatures } from "../lib/selectors";
import { compactNum } from "../lib/format";
import { PRODUCT_COLOR } from "../lib/theme";

// Palette for the feature-momentum trend lines.
const LINE_PALETTE = ["#6366f1", "#0891b2", "#e11d48", "#f59e0b", "#10b981", "#7c3aed"];
const humanizeRisk = (r: string) => r.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
// Strategic anchors + the highest-signal secondary features for the co-adoption matrix.
const COADOPT_KEYS = ["Recommendation", "Recommendation_SmartAlloc", "Tracking", "CONTROL_TOWER", "NDR_MANAGEMENT", "NDR_AI_AGENT", "EDD", "EDD_DS"];
// Short, DISTINCT axis labels (raw feature names collide: "Recommendation"/"Recommendation SmartAlloc"
// both start with "Recommendation"; "EDD"/"EDD DS" both start with "EDD").
const COADOPT_LABEL: Record<string, string> = {
  Recommendation: "Rec",
  Recommendation_SmartAlloc: "SmartAlloc",
  Tracking: "Track",
  CONTROL_TOWER: "Vantage",
  NDR_MANAGEMENT: "NDR",
  NDR_AI_AGENT: "Nova",
  EDD: "EDD",
  EDD_DS: "EDD DS",
};

export function Analytics() {
  const accounts = useData((s) => s.accounts);
  const meta = useData((s) => s.meta);
  const feats = useMemo(() => featureAdoption(accounts), [accounts]);

  const complete = meta?.complete_months ?? [];
  const penetration = useMemo(() => monthlyPenetration(accounts, complete), [accounts, complete]);
  const co = useMemo(() => {
    const present = COADOPT_KEYS.filter((k) => accounts.some((a) => a.features[k]));
    return coAdoption(accounts, present);
  }, [accounts]);
  const featName = (k: string) => accounts.find((a) => a.features[k])?.features[k]?.name ?? k;
  const coLabel = (k: string) => COADOPT_LABEL[k] ?? featName(k);

  const bubble = useMemo(
    () =>
      accounts
        .filter((a) => a.scale_value > 0)
        .map((a) => ({
          x: Math.round(Math.log10(a.scale_value + 1) * 100) / 100,
          y: strategicPlays(a).length,
          z: a.scoring.expansion_score,
          name: a.account,
        })),
    [accounts],
  );

  const momentum = useMemo(() => {
    const top = topVolumeFeatures(accounts, 4);
    return portfolioFeatureSeries(accounts, top, complete);
  }, [accounts, complete]);
  const momentumColors = useMemo(
    () => Object.fromEntries(momentum.map((s, i) => [s.name, LINE_PALETTE[i % LINE_PALETTE.length]])),
    [momentum],
  );
  const risks = useMemo(() => riskDistribution(accounts).map((r) => ({ risk: humanizeRisk(r.risk), n: r.n })), [accounts]);

  return (
    <div className="space-y-6">
      <PageHeader title="Product Adoption Analytics" subtitle="Cross-portfolio product lens — penetration, momentum, co-adoption, risk, and the whitespace map." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle hint="strategic-product adoption · complete months only">Penetration over time</SectionTitle>
          <PenetrationTrend
            series={penetration.map((p) => ({ name: p.product, points: p.points }))}
            colors={PRODUCT_COLOR}
          />
          <div className="mt-1 flex gap-3 text-xs text-ink-mute">
            {Object.entries(PRODUCT_COLOR).map(([k, c]) => (
              <span key={k} className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: c }} />{k}
              </span>
            ))}
            <span className="ml-auto">June excluded (partial)</span>
          </div>
        </Card>

        <Card>
          <SectionTitle hint="accounts adopting both features">Co-adoption</SectionTitle>
          <div className="overflow-x-auto">
            <table className="border-separate" style={{ borderSpacing: 4 }}>
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-panel" />
                  {co.keys.map((k) => (
                    <th key={k} className="w-14 px-0 pb-1 text-center text-[11px] font-semibold text-ink-mute" title={featName(k)}>
                      {coLabel(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {co.keys.map((rk, i) => (
                  <tr key={rk}>
                    <td className="sticky left-0 z-10 bg-panel whitespace-nowrap pr-2 text-right text-[11px] font-medium text-ink-soft" title={featName(rk)}>
                      {coLabel(rk)}
                    </td>
                    {co.keys.map((ck, j) => {
                      const denom = co.solo[i] || 1;
                      const pct = (co.counts[i][j] / denom) * 100;
                      const diag = i === j;
                      return (
                        <td key={ck} className="p-0 text-center">
                          <div
                            className="grid h-10 w-14 place-items-center rounded-md text-xs font-medium tabular-nums"
                            title={`${co.counts[i][j]} accounts use both ${featName(rk)} & ${featName(ck)}`}
                            style={{ background: diag ? "#eef2f7" : heatColor(pct), color: diag ? "#94a3b8" : pct > 45 ? "white" : "#334155" }}
                          >
                            {co.counts[i][j]}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-ink-mute">Cell = # accounts adopting both features; shade = share of the row feature's own base. Diagonal = the feature's total.</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle hint="total monthly volume of the top features · complete months">Feature momentum</SectionTitle>
          {momentum.length ? <MultiLineTrend series={momentum} colors={momentumColors} height={240} /> : <p className="text-sm text-ink-mute">No volume series available.</p>}
        </Card>
        <Card>
          <SectionTitle hint="# accounts carrying each risk flag">Risk distribution</SectionTitle>
          {risks.length ? (
            <StackedBars data={risks} xKey="risk" keys={["n"]} colors={{ n: "#e11d48" }} height={240} showLegend={false} />
          ) : (
            <p className="text-sm text-ink-mute">No risk flags raised across the portfolio.</p>
          )}
        </Card>
      </div>

      <Card>
        <SectionTitle hint="x = scale · y = # open strategic plays · size = score">Whitespace map</SectionTitle>
        <BubbleScatter data={bubble} />
      </Card>

      <TableSection title="Feature penetration" hint="accounts adopting each mapped feature">
        <table className="w-full">
          <thead className="border-y border-slate-200 bg-slate-50">
            <tr>
              <th className="th">Feature</th>
              <th className="th">Group</th>
              <th className="th">Adopted</th>
              <th className="th w-1/3">Penetration</th>
            </tr>
          </thead>
          <tbody>
            {feats.map((f) => (
              <tr key={f.key} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="td font-medium">
                  {f.star && <span className="mr-1 text-amber-500">★</span>}
                  {f.name}
                  {f.featureId ? <span className="ml-1 text-xs text-ink-mute">#{f.featureId}</span> : null}
                </td>
                <td className="td text-xs text-ink-mute">{f.group.replace(/_/g, " ")}</td>
                <td className="td tabular-nums">{compactNum(f.adopted)}</td>
                <td className="td">
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 rounded-full bg-slate-100">
                      <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${f.pct}%` }} />
                    </div>
                    <span className="w-10 text-right text-xs tabular-nums">{f.pct.toFixed(0)}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableSection>
    </div>
  );
}
