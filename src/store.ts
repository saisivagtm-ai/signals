import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Account,
  AccountFacts,
  CallSummary,
  CompanyIntel,
  CompanyIntelArtifact,
  SentimentScore,
  SentimentScoresArtifact,
  DealsByPipelineArtifact,
  PipelineDeal,
  PlayKey,
  InsightEntry,
  InsightsArtifact,
  Meta,
  RunRecord,
  TranscriptsByAccountArtifact,
} from "./types";
import { PLAY_LABEL } from "./types";

import { authHeaders, AUTH_ENABLED } from "./lib/supabase";

// DEMO BUILD: no AI backend. Everything is read from static fictional JSON files.
const AI_BACKEND = "";
const DEMO_MSG = "Demo mode — AI regeneration is switched off. The text shown was pre-generated from fictional data.";

// Data artifacts: in the cloud (auth on) fetch LIVE from the backend volume (reflects the daily
// cron refresh, no redeploy needed) with the user's JWT; locally read the static files as before.
async function fetchData(name: string): Promise<Response> {
  return AUTH_ENABLED
    ? fetch(`${AI_BACKEND}/data/${name}`, { headers: await authHeaders() })
    : fetch(`${import.meta.env.BASE_URL}data/${name}`);
}

// The backend restarts on every daily-refresh redeploy (and can cold-start), so it's briefly
// unreachable — a bare fetch then fails with "TypeError: Failed to fetch" or a 5xx and, with no
// retry, bricks the whole app on the error screen until a manual refresh. Retry the CRITICAL load a
// few times with backoff so a transient blip self-heals. Backoff: ~1s,2s,4s,8s (≈15s total).
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function fetchDataRetry(name: string, tries = 5): Promise<Response> {
  let lastErr: unknown = new Error("no attempt");
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetchData(name);
      if (res.status >= 500 && res.status <= 599 && i < tries - 1) {
        await sleep(1000 * 2 ** i); // backend restarting/deploying → retry
        continue;
      }
      return res;
    } catch (e) {
      lastErr = e; // network error (backend unreachable mid-redeploy) → retry
      if (i < tries - 1) await sleep(1000 * 2 ** i);
    }
  }
  throw lastErr;
}

// ---- Data store: loads the engine artifact + cached AI insights once --------
interface DataState {
  status: "idle" | "loading" | "ready" | "error";
  error?: string;
  meta?: Meta;
  accounts: Account[];
  byName: Record<string, Account>;
  insights: Record<string, InsightEntry>;
  digest?: { text: string; provenance: "ai" | "fallback"; model: string | null };
  insightsMeta?: InsightsArtifact["meta"];
  runs: RunRecord[];
  companyIntel: Record<string, CompanyIntel>;
  callsByAccount: Record<string, CallSummary[]>;
  sentimentScores: Record<string, SentimentScore>;
  dealsByPlay: Record<PlayKey, PipelineDeal[]>;
  // Team-shared whitespace picks (Supabase-backed via ai-backend), keyed by productStatusKey.
  // playKey is a strategic product (SmartAlloc/Nova/Vantage) OR, for secondary plays (no deal pipeline),
  // the raw play id — any play can be picked, not just the three headline ones.
  // Empty when AUTH_ENABLED is false — the app falls back to useWork's local-only picks instead.
  picks: Record<string, { pickedBy: string; owner: string; createdAt: string }>;
  load: () => Promise<void>;
  regenerate: (account: string) => Promise<{ ok: boolean; error?: string }>;
  loadIntel: (account: string) => Promise<{ ok: boolean; error?: string }>;
  pickWhitespace: (account: string, playKey: string, owner: string) => Promise<void>;
  unpickWhitespace: (account: string, playKey: string) => Promise<void>;
}

export const useData = create<DataState>((set, get) => ({
  status: "idle",
  accounts: [],
  byName: {},
  insights: {},
  runs: [],
  companyIntel: {},
  callsByAccount: {},
  sentimentScores: {},
  dealsByPlay: { SmartAlloc: [], Nova: [], Vantage: [] },
  picks: {},
  load: async () => {
    if (get().status === "loading" || get().status === "ready") return;
    set({ status: "loading" });
    try {
      const res = await fetchDataRetry("account_facts.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: AccountFacts = await res.json();
      const byName: Record<string, Account> = {};
      for (const a of data.accounts) byName[a.account] = a;
      set({ status: "ready", meta: data.meta, accounts: data.accounts, byName });
    } catch (e) {
      set({ status: "error", error: String(e) });
      return;
    }
    // Best-effort: cached AI insights + run log (the app works without them).
    try {
      const r = await fetchData("insights.json");
      if (r.ok) {
        const art: InsightsArtifact = await r.json();
        set({ insights: art.insights ?? {}, digest: art.digest, insightsMeta: art.meta });
      }
    } catch {
      /* no insights artifact yet */
    }
    try {
      const r = await fetchData("runs.json");
      if (r.ok) set({ runs: (await r.json()) as RunRecord[] });
    } catch {
      /* no run log yet */
    }
    try {
      const r = await fetchData("company_intel.json");
      if (r.ok) {
        const art: CompanyIntelArtifact = await r.json();
        set({ companyIntel: art.intel ?? {} });
      }
    } catch {
      /* no company-intel artifact yet */
    }
    try {
      const r = await fetchData("transcripts_by_account.json");
      if (r.ok) {
        const art: TranscriptsByAccountArtifact = await r.json();
        set({ callsByAccount: art.byAccount ?? {} });
      }
    } catch {
      /* no transcripts artifact yet */
    }
    try {
      const r = await fetchData("sentiment_scores.json");
      if (r.ok) {
        const art: SentimentScoresArtifact = await r.json();
        set({ sentimentScores: art.scores ?? {} });
      }
    } catch {
      /* no sentiment-scores artifact yet */
    }
    try {
      const r = await fetchData("deals_by_pipeline.json");
      if (r.ok) {
        const art: DealsByPipelineArtifact = await r.json();
        set({ dealsByPlay: art.byPlay ?? { SmartAlloc: [], Nova: [], Vantage: [] } });
      }
    } catch {
      /* no deals artifact yet */
    }
    // Team-shared whitespace picks are only backend-resident — no static artifact, and only
    // meaningful once auth is on (else picks stay local-only, see useWork.inProgressByKey).
    if (AUTH_ENABLED) {
      try {
        const r = await fetch(`${AI_BACKEND}/whitespace-picks`, { headers: await authHeaders() });
        if (r.ok) {
          const { picks } = (await r.json()) as { picks: { account: string; playKey: string; pickedBy: string; owner: string; createdAt: string }[] };
          const byKey: Record<string, { pickedBy: string; owner: string; createdAt: string }> = {};
          for (const p of picks ?? []) byKey[productStatusKey(p.account, p.playKey)] = { pickedBy: p.pickedBy, owner: p.owner, createdAt: p.createdAt };
          set({ picks: byKey });
        }
      } catch {
        /* whitespace-picks unreachable — treat as none picked yet */
      }
    }
  },
  regenerate: async (account) => {
    if (!AI_BACKEND) return { ok: false, error: DEMO_MSG };
    try {
      const r = await fetch(`${AI_BACKEND}/generate-brief`, {
        method: "POST",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ account }),
      });
      if (!r.ok) return { ok: false, error: `backend HTTP ${r.status}` };
      const entry = (await r.json()) as InsightEntry & { account: string };
      set((st) => ({ insights: { ...st.insights, [account]: entry } }));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: `AI backend unreachable at ${AI_BACKEND}` };
    }
  },
  loadIntel: async (account) => {
    if (!AI_BACKEND) return { ok: false, error: DEMO_MSG };
    try {
      const r = await fetch(`${AI_BACKEND}/company-intel`, {
        method: "POST",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ account }),
      });
      if (!r.ok) return { ok: false, error: `backend HTTP ${r.status}` };
      const intel = (await r.json()) as CompanyIntel;
      set((st) => ({ companyIntel: { ...st.companyIntel, [account]: intel } }));
      return { ok: true };
    } catch {
      return { ok: false, error: `AI backend unreachable at ${AI_BACKEND}` };
    }
  },
  pickWhitespace: async (account, playKey, owner) => {
    if (!AUTH_ENABLED) {
      const key = productStatusKey(account, playKey);
      useWork.getState().markInProgress(key);
      useWork.getState().setOwner(key, owner);
      return;
    }
    // Optimistic: reflect the pick immediately, reconciled by the next full load().
    set((st) => ({ picks: { ...st.picks, [productStatusKey(account, playKey)]: { pickedBy: "", owner, createdAt: new Date().toISOString() } } }));
    try {
      await fetch(`${AI_BACKEND}/whitespace-picks`, {
        method: "POST",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ account, playKey, owner }),
      });
    } catch {
      /* best-effort — a failed pick just won't stick past the next load() */
    }
  },
  unpickWhitespace: async (account, playKey) => {
    if (!AUTH_ENABLED) return useWork.getState().clearInProgress(productStatusKey(account, playKey));
    set((st) => {
      const next = { ...st.picks };
      delete next[productStatusKey(account, playKey)];
      return { picks: next };
    });
    try {
      await fetch(`${AI_BACKEND}/whitespace-picks`, {
        method: "DELETE",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ account, playKey }),
      });
    } catch {
      /* best-effort — a failed unpick just reappears on the next load() */
    }
  },
}));

// ---- Workflow store: rep-facing state, persisted locally (no backend in V1) --
// Whitespace status: does a deal exist for this account × play?  "Deal created" is AUTO-derived from a
// matched open deal in that play's pipeline (see dealAccountsByPlay); "In progress" is the one MANUAL
// mark an AE sets after picking an account but before a deal exists; "Open whitespace" is the default.
export type WhitespaceStatus = "Open whitespace" | "In progress" | "Deal created";
export const WHITESPACE_STATUSES: WhitespaceStatus[] = ["Open whitespace", "In progress", "Deal created"];

// Manual in-progress marks + auto deal-created are both keyed by `${account}::${playKey}`, where
// playKey is a strategic product (PlayKey) or, for secondary plays, the raw play id.
export function productStatusKey(account: string, playKey: string): string {
  return `${account}::${playKey}`;
}

// Accounts that already have an open deal in each play's pipeline (from deals_by_pipeline.accountMatch).
export function dealAccountsByPlay(dealsByPlay: Record<PlayKey, PipelineDeal[]>): Record<PlayKey, Set<string>> {
  const out: Record<PlayKey, Set<string>> = { SmartAlloc: new Set(), Nova: new Set(), Vantage: new Set() };
  (["SmartAlloc", "Nova", "Vantage"] as PlayKey[]).forEach((k) => {
    for (const d of dealsByPlay[k] ?? []) if (d.accountMatch) out[k].add(d.accountMatch);
  });
  return out;
}

// Resolve the status of one whitespace opportunity (account × play): Deal created > In progress > Open.
// `play` is a strategic product (PlayKey, tied to a CRM deal pipeline) or a secondary play's raw id
// (no deal pipeline exists for those, so they can only ever be "In progress" or "Open whitespace").
export function resolveWhitespaceStatus(
  account: string,
  play: string,
  dealAccounts: Record<string, Set<string>>,
  inProgress: Record<string, true>,
): WhitespaceStatus {
  if (dealAccounts[play]?.has(account)) return "Deal created";
  if (inProgress[productStatusKey(account, play)]) return "In progress";
  return "Open whitespace";
}

export interface SavedView {
  id: string;
  name: string;
  filters: ExplorerFilters;
}

// Multi-select filter fields — each is a list of accepted values, [] = all (no filter applied).
export const FILTER_ARRAY_KEYS = [
  "play", "tier", "readiness", "momentum", "status", "owner", "category", "subCategory", "csm", "supportPoc",
] as const;
export type FilterArrayKey = (typeof FILTER_ARRAY_KEYS)[number];

export interface ExplorerFilters {
  search: string;
  play: string[];
  strategicOnly: boolean;
  tier: string[];
  readiness: string[];
  momentum: string[];
  status: string[];
  owner: string[];
  category: string[]; // ground-truth Category (account.category)
  subCategory: string[]; // narrowed to selected `category`'s values when any are selected
  csm: string[];
  supportPoc: string[];
  minScore: number;
  minSentimentScore: number;
  minShipments: number; // ground-truth total_shipments from the Master Data Sheet
}

export const EMPTY_FILTERS: ExplorerFilters = {
  search: "",
  play: [],
  strategicOnly: false,
  tier: [],
  readiness: [],
  momentum: [],
  status: [],
  owner: [],
  category: [],
  subCategory: [],
  csm: [],
  supportPoc: [],
  minScore: 0,
  minSentimentScore: 0,
  minShipments: 0,
};

// Defensive coercion for filters coming from an older single-value shape (a saved view created
// before multi-select, or a hand-edited URL) — a bare string becomes a one-item list.
export function normalizeExplorerFilters(raw: Partial<Record<keyof ExplorerFilters, unknown>>): ExplorerFilters {
  const f: ExplorerFilters = { ...EMPTY_FILTERS };
  if (typeof raw.search === "string") f.search = raw.search;
  if (typeof raw.strategicOnly === "boolean") f.strategicOnly = raw.strategicOnly;
  if (typeof raw.minScore === "number") f.minScore = raw.minScore;
  if (typeof raw.minSentimentScore === "number") f.minSentimentScore = raw.minSentimentScore;
  if (typeof raw.minShipments === "number") f.minShipments = raw.minShipments;
  for (const k of FILTER_ARRAY_KEYS) {
    const v = raw[k];
    f[k] = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" && v ? [v] : [];
  }
  return f;
}

// URL <-> filters, so the current filter set survives navigating away and back (browser back/
// forward restores the query string, and we re-derive `filters` from it on mount).
export function filtersToSearchParams(f: ExplorerFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.search) p.set("search", f.search);
  if (f.strategicOnly) p.set("strategicOnly", "1");
  if (f.minScore) p.set("minScore", String(f.minScore));
  if (f.minSentimentScore) p.set("minSentimentScore", String(f.minSentimentScore));
  if (f.minShipments) p.set("minShipments", String(f.minShipments));
  for (const k of FILTER_ARRAY_KEYS) {
    if (f[k].length) p.set(k, f[k].join(","));
  }
  return p;
}

export function searchParamsToFilters(params: URLSearchParams): ExplorerFilters {
  const f: ExplorerFilters = { ...EMPTY_FILTERS };
  f.search = params.get("search") ?? "";
  f.strategicOnly = params.get("strategicOnly") === "1";
  f.minScore = Number(params.get("minScore") ?? 0);
  f.minSentimentScore = Number(params.get("minSentimentScore") ?? 0);
  f.minShipments = Number(params.get("minShipments") ?? 0);
  for (const k of FILTER_ARRAY_KEYS) {
    const raw = params.get(k);
    f[k] = raw ? raw.split(",").filter(Boolean) : [];
  }
  return f;
}

// Same filter set regardless of array order — used to dedupe recent filters and to tell whether
// the current filter bar matches a saved/recent entry (so it can be highlighted as active).
// Inputs are normalized first: saved views persisted before multi-select shipped (or a hand-edited
// URL) can still carry a bare string instead of an array for a FILTER_ARRAY_KEYS field.
export function filtersEqual(rawA: Partial<Record<keyof ExplorerFilters, unknown>>, rawB: Partial<Record<keyof ExplorerFilters, unknown>>): boolean {
  const a = normalizeExplorerFilters(rawA);
  const b = normalizeExplorerFilters(rawB);
  if (a.search !== b.search || a.strategicOnly !== b.strategicOnly || a.minScore !== b.minScore || a.minSentimentScore !== b.minSentimentScore || a.minShipments !== b.minShipments) return false;
  return FILTER_ARRAY_KEYS.every((k) => a[k].length === b[k].length && a[k].every((v) => b[k].includes(v)));
}

// Short human-readable description of the active filters — used as the label for a saved view /
// recent-filter row in the sidebar, so the user can tell entries apart without reopening them.
export function filterSummary(raw: Partial<Record<keyof ExplorerFilters, unknown>>): string {
  const f = normalizeExplorerFilters(raw);
  const parts: string[] = [];
  if (f.search) parts.push(`"${f.search}"`);
  if (f.strategicOnly) parts.push("★ strategic");
  if (f.play.length) parts.push(f.play.map((p) => PLAY_LABEL[p as PlayKey] ?? p).join(", "));
  if (f.tier.length) parts.push(f.tier.join(", "));
  if (f.readiness.length) parts.push(f.readiness.join(", "));
  if (f.momentum.length) parts.push(f.momentum.join(", "));
  if (f.status.length) parts.push(f.status.join(", "));
  if (f.owner.length) parts.push(`owner: ${f.owner.join(", ")}`);
  if (f.category.length) parts.push(f.category.join(", "));
  if (f.subCategory.length) parts.push(f.subCategory.join(", "));
  if (f.csm.length) parts.push(`CSM: ${f.csm.join(", ")}`);
  if (f.supportPoc.length) parts.push(`POC: ${f.supportPoc.join(", ")}`);
  if (f.minScore) parts.push(`score ≥ ${f.minScore}`);
  if (f.minSentimentScore) parts.push(`sentiment ≥ ${f.minSentimentScore}`);
  if (f.minShipments) parts.push(`shipments ≥ ${f.minShipments.toLocaleString()}`);
  return parts.length ? parts.join(" · ") : "No filters";
}

interface WorkState {
  // Manual "In progress" marks, keyed by `${account}::${product}` (productStatusKey).
  inProgressByKey: Record<string, true>;
  ownerByRow: Record<string, string>; // keyed by rowKey `${account}::${playId}`
  notesByAccount: Record<string, string>;
  savedViews: SavedView[];
  recentFilters: ExplorerFilters[]; // most-recent first, capped — auto-tracked as the user filters
  markInProgress: (key: string) => void;
  clearInProgress: (key: string) => void;
  setOwner: (rowKey: string, owner: string) => void;
  setNote: (account: string, note: string) => void;
  addView: (v: SavedView) => void;
  removeView: (id: string) => void;
  addRecentFilter: (f: ExplorerFilters) => void;
  removeRecentFilter: (index: number) => void;
}

const MAX_RECENT_FILTERS = 8;

export const useWork = create<WorkState>()(
  persist(
    (set) => ({
      inProgressByKey: {},
      ownerByRow: {},
      notesByAccount: {},
      savedViews: [
        { id: "nova", name: "My Nova targets", filters: { ...EMPTY_FILTERS, play: ["nova"] } },
        { id: "ready-smartalloc", name: "Ready-now SmartAlloc", filters: { ...EMPTY_FILTERS, play: ["smartalloc"], readiness: ["Ready-now"] } },
        { id: "strategic", name: "Strategic, score 80+", filters: { ...EMPTY_FILTERS, strategicOnly: true, minScore: 80 } },
      ],
      recentFilters: [],
      markInProgress: (key) => set((st) => ({ inProgressByKey: { ...st.inProgressByKey, [key]: true } })),
      clearInProgress: (key) =>
        set((st) => {
          const next = { ...st.inProgressByKey };
          delete next[key];
          return { inProgressByKey: next };
        }),
      setOwner: (rowKey, owner) => set((st) => ({ ownerByRow: { ...st.ownerByRow, [rowKey]: owner } })),
      setNote: (account, note) => set((st) => ({ notesByAccount: { ...st.notesByAccount, [account]: note } })),
      addView: (v) => set((st) => ({ savedViews: [...st.savedViews.filter((x) => x.id !== v.id), v] })),
      removeView: (id) => set((st) => ({ savedViews: st.savedViews.filter((x) => x.id !== id) })),
      addRecentFilter: (f) =>
        set((st) => {
          const normalized = normalizeExplorerFilters(f);
          return { recentFilters: [normalized, ...st.recentFilters.filter((x) => !filtersEqual(x, normalized))].slice(0, MAX_RECENT_FILTERS) };
        }),
      removeRecentFilter: (index) => set((st) => ({ recentFilters: st.recentFilters.filter((_, i) => i !== index) })),
    }),
    // Persist key unchanged: the new store simply never reads the old `statusByRow` (5-value WorkStatus),
    // so it's dead data in existing localStorage — notes/owners/saved views are preserved.
    { name: "signal-demo-work" },
  ),
);

// The one manual "in progress" (picked) map, sourced from the team-shared backend when auth is on,
// else from the local-only useWork store — callers just pass this into resolveWhitespaceStatus and
// never branch on AUTH_ENABLED themselves.
export function useInProgressMap(): Record<string, true> {
  const picks = useData((s) => s.picks);
  const localInProgress = useWork((s) => s.inProgressByKey);
  return useMemo(() => {
    if (!AUTH_ENABLED) return localInProgress;
    const out: Record<string, true> = {};
    for (const k of Object.keys(picks)) out[k] = true;
    return out;
  }, [picks, localInProgress]);
}

// The one rep-owner assignment per picked whitespace — sourced from the team-shared backend when
// auth is on (the owner chosen at pick time), else from the local-only useWork store.
export function useOwnerMap(): Record<string, string> {
  const picks = useData((s) => s.picks);
  const localOwners = useWork((s) => s.ownerByRow);
  return useMemo(() => {
    if (!AUTH_ENABLED) return localOwners;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(picks)) if (v.owner) out[k] = v.owner;
    return out;
  }, [picks, localOwners]);
}

// Reps a whitespace can be assigned to when picked. "Unassigned" is the column's own placeholder —
// never offered as a pick-time owner choice.
export const PICK_OWNERS = ["Anvi", "Ritvik", "Mihika", "Advik", "Kiaan", "Zoravar"];

export function rowKey(account: string, playId: string) {
  return `${account}::${playId}`;
}
