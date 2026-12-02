import type { Account, Play } from "../types";
import { PLAY_LABEL, PLAY_PRODUCT } from "../types";
import { BAND_ORDER, READINESS_ORDER, TIER_ORDER } from "./format";

export type Product = "Vantage" | "SmartAlloc" | "Nova";
export const PRODUCTS: Product[] = ["Vantage", "SmartAlloc", "Nova"];

// Which underlying feature proves a strategic product is ADOPTED.
export const PRODUCT_FEATURE: Record<Product, string> = {
  Vantage: "CONTROL_TOWER",
  SmartAlloc: "Recommendation_SmartAlloc",
  Nova: "NDR_AI_AGENT",
};

export function strategicPlays(a: Account): Play[] {
  return a.scoring.plays.filter((p) => p.kind === "strategic");
}
export function secondaryPlays(a: Account): Play[] {
  return a.scoring.plays.filter((p) => p.kind === "secondary");
}
export function topPlay(a: Account): Play | undefined {
  return a.scoring.plays[0];
}
export function hasPlay(a: Account, id: string): boolean {
  return a.scoring.plays.some((p) => p.id === id);
}
export function productAdopted(a: Account, product: Product): boolean {
  return Boolean(a.features[PRODUCT_FEATURE[product]]?.adopted);
}
// Open strategic opportunity for a product = engine fired a matching play.
export function productOpen(a: Account, product: Product): boolean {
  return strategicPlays(a).some((p) => PLAY_PRODUCT[p.id] === product);
}
export function hasAnyWhitespace(a: Account): boolean {
  return strategicPlays(a).length > 0;
}

export interface ProductStat {
  product: Product;
  adopted: number;
  whitespace: number;
  penetrationPct: number;
}
export function productStats(accounts: Account[]): ProductStat[] {
  return PRODUCTS.map((product) => {
    let adopted = 0;
    let whitespace = 0;
    for (const a of accounts) {
      if (productAdopted(a, product)) adopted++;
      if (productOpen(a, product)) whitespace++;
    }
    return {
      product,
      adopted,
      whitespace,
      penetrationPct: accounts.length ? (adopted / accounts.length) * 100 : 0,
    };
  });
}

export interface Kpis {
  total: number;
  withWhitespace: number;
  openOpps: number;
  readyNow: number;
}
export function kpis(accounts: Account[]): Kpis {
  let withWhitespace = 0;
  let openOpps = 0;
  let readyNow = 0;
  for (const a of accounts) {
    const strat = strategicPlays(a);
    if (strat.length) withWhitespace++;
    openOpps += a.scoring.plays.length;
    if (a.scoring.readiness === "Ready-now") readyNow++;
  }
  return { total: accounts.length, withWhitespace, openOpps, readyNow };
}

// Opportunity funnel: accounts -> with strategic whitespace -> ready-now -> very-high value.
export function funnel(accounts: Account[]) {
  const withWs = accounts.filter(hasAnyWhitespace);
  const ready = withWs.filter((a) => a.scoring.readiness === "Ready-now");
  const veryHigh = ready.filter((a) => a.scoring.value_band === "Very-High" || a.scoring.value_band === "High");
  return [
    { stage: "All accounts", n: accounts.length },
    { stage: "Strategic whitespace", n: withWs.length },
    { stage: "Ready-now", n: ready.length },
    { stage: "High value", n: veryHigh.length },
  ];
}

// One row per (account × play) for the Opportunity Explorer.
export interface OppRow {
  account: Account;
  play: Play;
  isStrategic: boolean;
}
export function opportunityRows(accounts: Account[]): OppRow[] {
  const rows: OppRow[] = [];
  for (const a of accounts) {
    for (const p of a.scoring.plays) {
      rows.push({ account: a, play: p, isStrategic: p.kind === "strategic" });
    }
  }
  return rows;
}

// Segment rollups by scale tier.
export interface SegmentRollup {
  tier: string;
  n: number;
  avgScore: number;
  readyNow: number;
  whitespacePct: number;
  vantagePen: number;
  smartallocPen: number;
  novaPen: number;
}
export function segmentRollups(accounts: Account[]): SegmentRollup[] {
  const tiers = ["Enterprise", "Mid", "SMB", "Long-tail"];
  return tiers.map((tier) => {
    const grp = accounts.filter((a) => a.scale_tier === tier);
    const n = grp.length || 1;
    const pen = (product: Product) => (grp.filter((a) => productAdopted(a, product)).length / n) * 100;
    return {
      tier,
      n: grp.length,
      avgScore: grp.reduce((s, a) => s + a.scoring.expansion_score, 0) / n,
      readyNow: grp.filter((a) => a.scoring.readiness === "Ready-now").length,
      whitespacePct: (grp.filter(hasAnyWhitespace).length / n) * 100,
      vantagePen: pen("Vantage"),
      smartallocPen: pen("SmartAlloc"),
      novaPen: pen("Nova"),
    };
  });
}

// Product adoption analytics: per mapped feature, how many accounts adopted it.
export interface FeatureAdoption {
  key: string;
  name: string;
  featureId: number | null;
  group: string;
  star?: string;
  adopted: number;
  pct: number;
}
export function featureAdoption(accounts: Account[]): FeatureAdoption[] {
  const acc: Record<string, FeatureAdoption> = {};
  for (const a of accounts) {
    for (const [key, f] of Object.entries(a.features)) {
      if (f.billing_signal) continue;
      if (!acc[key]) {
        acc[key] = { key, name: f.name, featureId: f.feature_id, group: f.group, star: f.star, adopted: 0, pct: 0 };
      }
      if (f.adopted) acc[key].adopted++;
    }
  }
  const n = accounts.length || 1;
  return Object.values(acc)
    .map((x) => ({ ...x, pct: (x.adopted / n) * 100 }))
    .sort((a, b) => b.adopted - a.adopted);
}

// --- Phase 4: co-adoption, MoM penetration, movers (complete-months only) ---

// Count of accounts adopting BOTH features, for a feature×feature heatmap.
export function coAdoption(accounts: Account[], keys: string[]): { keys: string[]; counts: number[][]; solo: number[] } {
  const counts = keys.map(() => keys.map(() => 0));
  const solo = keys.map(() => 0);
  for (const a of accounts) {
    const has = keys.map((k) => Boolean(a.features[k]?.adopted));
    for (let i = 0; i < keys.length; i++) {
      if (has[i]) solo[i]++;
      for (let j = 0; j < keys.length; j++) if (has[i] && has[j]) counts[i][j]++;
    }
  }
  return { keys, counts, solo };
}

// Per strategic product, the % of accounts active each COMPLETE month (series value > 0).
// June (partial) is excluded — pass only complete months.
export function monthlyPenetration(
  accounts: Account[],
  completeMonths: string[],
): { product: Product; points: { m: string; pct: number }[] }[] {
  const n = accounts.length || 1;
  return PRODUCTS.map((product) => {
    const key = PRODUCT_FEATURE[product];
    const points = completeMonths.map((m) => {
      let active = 0;
      for (const a of accounts) {
        const pt = a.series[key]?.find((p) => p.m === m);
        if (pt && pt.v > 0) active++;
      }
      return { m, pct: (active / n) * 100 };
    });
    return { product, points };
  });
}

export interface Movers {
  product: Product;
  from: string;
  to: string;
  newlyActive: string[]; // accounts 0 -> >0
  newlyDormant: string[]; // accounts >0 -> 0
}

// Accounts that flipped active/dormant on each strategic feature between the last two
// COMPLETE months. (True score-based "top movers" needs retained historical snapshots.)
export function strategicMovers(accounts: Account[], completeMonths: string[]): Movers[] {
  const to = completeMonths[completeMonths.length - 1];
  const from = completeMonths[completeMonths.length - 2];
  if (!from || !to) return [];
  const val = (a: Account, key: string, m: string) => a.series[key]?.find((p) => p.m === m)?.v ?? 0;
  return PRODUCTS.map((product) => {
    const key = PRODUCT_FEATURE[product];
    const newlyActive: string[] = [];
    const newlyDormant: string[] = [];
    for (const a of accounts) {
      const a0 = val(a, key, from);
      const a1 = val(a, key, to);
      if (a0 === 0 && a1 > 0) newlyActive.push(a.account);
      else if (a0 > 0 && a1 === 0) newlyDormant.push(a.account);
    }
    return { product, from, to, newlyActive, newlyDormant };
  });
}

// --- Distributions & richer dashboards (all pure, from account_facts) -------

const SCORE_BUCKETS = [
  { label: "0–20", lo: 0, hi: 20 },
  { label: "20–40", lo: 20, hi: 40 },
  { label: "40–60", lo: 40, hi: 60 },
  { label: "60–80", lo: 60, hi: 80 },
  { label: "80–100", lo: 80, hi: 101 },
];

// Score histogram, stacked by tier → rows keyed { bucket, Enterprise, Mid, SMB, Long-tail }.
export function scoreDistributionByTier(accounts: Account[]): Record<string, number | string>[] {
  return SCORE_BUCKETS.map((b) => {
    const row: Record<string, number | string> = { bucket: b.label };
    for (const tier of TIER_ORDER) row[tier] = 0;
    for (const a of accounts) {
      const s = a.scoring.expansion_score;
      if (s >= b.lo && s < b.hi) row[a.scale_tier] = (row[a.scale_tier] as number) + 1;
    }
    return row;
  });
}

// Generic "count of accounts per category, by tier" → x = tier, stacked by category.
function countByTier(accounts: Account[], categories: string[], pick: (a: Account) => string): Record<string, number | string>[] {
  return TIER_ORDER.map((tier) => {
    const row: Record<string, number | string> = { tier };
    for (const c of categories) row[c] = 0;
    for (const a of accounts) if (a.scale_tier === tier) row[pick(a)] = ((row[pick(a)] as number) ?? 0) + 1;
    return row;
  });
}
export const readinessByTier = (accounts: Account[]) => countByTier(accounts, READINESS_ORDER, (a) => a.scoring.readiness);
export const valueBandByTier = (accounts: Account[]) => countByTier(accounts, BAND_ORDER, (a) => a.scoring.value_band);

// Tier × play firing matrix → % of each tier's accounts with that play open. For a heatmap.
export function playFiringByTier(accounts: Account[], topN = 8): { tiers: string[]; plays: { id: string; label: string }[]; pct: number[][] } {
  const freq: Record<string, number> = {};
  for (const a of accounts) for (const p of a.scoring.plays) freq[p.id] = (freq[p.id] ?? 0) + 1;
  const playIds = Object.keys(freq)
    .sort((x, y) => freq[y] - freq[x])
    .slice(0, topN);
  const pct = TIER_ORDER.map((tier) => {
    const grp = accounts.filter((a) => a.scale_tier === tier);
    const n = grp.length || 1;
    return playIds.map((id) => (grp.filter((a) => a.scoring.plays.some((p) => p.id === id)).length / n) * 100);
  });
  return { tiers: TIER_ORDER, plays: playIds.map((id) => ({ id, label: PLAY_LABEL[id] ?? id })), pct };
}

// Risk flags ranked by how many accounts carry them.
export function riskDistribution(accounts: Account[]): { risk: string; n: number }[] {
  const acc: Record<string, number> = {};
  for (const a of accounts) for (const r of a.scoring.risks) acc[r] = (acc[r] ?? 0) + 1;
  return Object.entries(acc)
    .map(([risk, n]) => ({ risk, n }))
    .sort((a, b) => b.n - a.n);
}

// Top features by total adopted volume across the portfolio.
export function topVolumeFeatures(accounts: Account[], n = 4): { key: string; name: string }[] {
  const vol: Record<string, { name: string; v: number }> = {};
  for (const a of accounts)
    for (const [key, f] of Object.entries(a.features)) {
      if (!f.adopted || f.billing_signal) continue;
      vol[key] ??= { name: f.name, v: 0 };
      vol[key].v += f.volume_sum;
    }
  return Object.entries(vol)
    .sort((a, b) => b[1].v - a[1].v)
    .slice(0, n)
    .map(([key, x]) => ({ key, name: x.name }));
}

// Portfolio-wide monthly volume per feature key (complete months only) → MultiLineTrend series.
export function portfolioFeatureSeries(
  accounts: Account[],
  features: { key: string; name: string }[],
  completeMonths: string[],
): { name: string; points: { m: string; v: number }[] }[] {
  return features.map((f) => ({
    name: f.name,
    points: completeMonths.map((m) => {
      let v = 0;
      for (const a of accounts) v += a.series[f.key]?.find((p) => p.m === m)?.v ?? 0;
      return { m, v };
    }),
  }));
}

// Nearest peers in the same tier by expansion score (for Account360 context).
export function peerAccounts(accounts: Account[], account: Account, n = 5): Account[] {
  return accounts
    .filter((a) => a.scale_tier === account.scale_tier && a.account !== account.account)
    .sort((a, b) => Math.abs(a.scoring.expansion_score - account.scoring.expansion_score) - Math.abs(b.scoring.expansion_score - account.scoring.expansion_score))
    .slice(0, n);
}

// One account's headline metrics vs the mean of its tier (for the benchmark bars).
export function accountVsTierAvg(accounts: Account[], account: Account): { label: string; value: number; avg: number; fmt?: (n: number) => string }[] {
  const grp = accounts.filter((a) => a.scale_tier === account.scale_tier);
  const n = grp.length || 1;
  const totalVol = (a: Account) => Object.values(a.features).reduce((s, f) => (f.billing_signal ? s : s + f.volume_sum), 0);
  const mean = (fn: (a: Account) => number) => grp.reduce((s, a) => s + fn(a), 0) / n;
  return [
    { label: "Expansion score", value: account.scoring.expansion_score, avg: Math.round(mean((a) => a.scoring.expansion_score)), fmt: (x) => String(Math.round(x)) },
    { label: "Features adopted", value: account.breadth, avg: Math.round(mean((a) => a.breadth)), fmt: (x) => String(Math.round(x)) },
    { label: "Total monthly volume", value: totalVol(account), avg: Math.round(mean(totalVol)) },
    { label: "Open plays", value: account.scoring.plays.length, avg: Math.round(mean((a) => a.scoring.plays.length)), fmt: (x) => String(Math.round(x)) },
  ];
}
