// Types mirror etl/out/account_facts.json (the engine artifact). The frontend
// NEVER recomputes scores — it only reads these shapes.

export type Momentum = "Growing" | "Stable" | "Declining" | "Dormant";
export type ValueBand = "Low" | "Med" | "High" | "Very-High";
export type Readiness = "Ready-now" | "Nurture" | "Protect-first";
export type ScaleTier = "Enterprise" | "Mid" | "SMB" | "Long-tail";
export type PlayKind = "strategic" | "secondary";

export interface FeatureFacts {
  feature_id: number | null;
  name: string;
  group: string;
  adopted: boolean;
  billing_signal?: boolean; // additive standalone billing sub-metric, not a distinct product —
                             // excluded from breadth/leaderboard aggregation to avoid double-counting
                             // a volume already rolled into a sibling feature
  volume_sum: number;
  volume_avg: number;
  volume_june?: number;   // latest partial-month (June) volume — recency, Usage tab only
  used_recent?: boolean;  // adopted OR active through June (same floor)
  churned?: boolean;      // had early usage but last two complete months = 0
  momentum: Momentum;
  consistency: number;
  star?: "Vantage" | "SmartAlloc" | "Nova";
  diagnostics?: {
    breakdown?: Record<string, number>;
    modules?: Record<string, boolean>;
    versions?: Record<string, number>;
    on_cp_gateway?: boolean;
  };
}

export interface SuiteFacts {
  name: string;
  adopted: boolean;
  volume_sum: number;
  consistency: number;
  momentum: Momentum;
}

export interface SeriesPoint {
  m: string;
  v: number;
  partial: boolean;
}

export interface Play {
  id: string;
  kind: PlayKind;
  rule_id: string;
  signal: Record<string, unknown>;
  rationale: string;
  benefit_basis: string;
  whitespace_score?: number; // 0-100 per-play whitespace magnitude (volume only, strategic plays)
  play_score?: number; // 0-100 per-play composite: volume + this play's own momentum - account risk (§2 ranking key, ALL plays)
}

export interface Scoring {
  expansion_score: number;
  rank_portfolio: number;
  rank_segment: number;
  value_band: ValueBand;
  readiness: Readiness;
  decomposition: {
    base: number;
    scale: number;
    whitespace: number;
    secondary: number;
    momentum: number;
    risk_drag: number;
  };
  risks: string[];
  plays: Play[];
}

// Ground-truth shipment/logistics sheet (Master Data Sheet) — additive display data,
// never fed into scoring. Null fields = account absent from the sheet.
export interface Logistics {
  total_shipments: number | null;
  cod_shipments: number | null;
  cod_pct: number | null;
  prepaid_shipments: number | null;
  prepaid_pct: number | null;
  avg_delivery_tat_days: number | null;
  rto_marked_count: number | null;
  rto_pct: number | null;
  rto_delivered_count: number | null;
  total_ndr_count: number | null;
  num_courier_partners: number | null;
  courier_partners: string[];
}

export interface Account {
  account: string;
  scale_tier: ScaleTier;
  scale_value: number;
  breadth: number;
  features: Record<string, FeatureFacts>;
  suites: Record<string, SuiteFacts>;
  series: Record<string, SeriesPoint[]>;
  scoring: Scoring;
  churned_features?: string[]; // adopted products silent in June (zero usage)
  company_churned?: boolean;   // was active but ZERO usage across ALL products in June
  // Ground-truth account directory (etl/data/account_directory.csv) — domain always populated
  // when matched, CSM/support_poc default to "No CSM"/"No Support" when blank, category/sub_category
  // default to "" when unmatched/blank.
  domain: string | null;
  csm: string;
  support_poc: string;
  category: string;
  sub_category: string;
  // Optional: older/stale data sources (e.g. a backend data bundle built before this field
  // existed) may omit it entirely — always guard with `?.` when reading.
  logistics?: Logistics;
}

export interface EngineConfig {
  scale_tiers: Record<string, number>;
  tiers: Record<string, { ndr_high: number; rec_high: number; tracking_high: number }>;
  weights: {
    strategic: Record<string, number>;
    secondary: number;
    momentum_growing: number;
    risk_drag: Record<string, number>;
  };
  nova_scaleup_ratio: number;
  value_bands: Record<string, number>;
}

export interface Meta {
  complete_months: string[];
  partial_months: string[];
  partial_labels: Record<string, string>;
  generated_at: string;
  n_accounts: number;
  source_csv: string;
  config?: EngineConfig;
}

export interface AccountFacts {
  meta: Meta;
  accounts: Account[];
}

// ---- Phase 3 AI insights (from ai-backend/out/insights.json) ----
export interface InsightPlay {
  name: string; // play id
  pitch: string;
  benefit_basis: string;
}
export interface InsightEntry {
  brief: string;
  plays: InsightPlay[];
  risks: string[];
  provenance: "ai" | "fallback";
  model: string | null;
  fired_plays: string[];
  generated_at: string;
}
export interface InsightsArtifact {
  meta: { data_month: string; generated_at: string; n_accounts: number; key_present: boolean };
  digest: { text: string; provenance: "ai" | "fallback"; model: string | null };
  insights: Record<string, InsightEntry>;
}
// ---- Phase 5 V2 Company Intelligence (from ai-backend/out/company_intel.json) ----
export interface Cited {
  claim: string;
  source_url: string;
}
export type DealVia = "company" | "contact" | "name";
export interface CrmDeal {
  id?: string;
  name: string;
  stage: string;
  amount: number | null;
  currency: string | null;
  closeDate: string | null;
  via?: DealVia; // how the deal was found: company / contact / name search
  hubspotUrl?: string;
}
export interface CrmActivity {
  type: "note" | "call" | "email" | "meeting" | "task";
  title: string;
  snippet: string;
  timestamp: string | null;
  direction?: string | null;
  hubspotUrl?: string;
  source?: "company" | "deal" | "contact";
  sourceName?: string;
}
export interface CrmContact {
  id: string;
  name: string;
  title: string | null;
  email: string | null;
  hubspotUrl: string;
}
export interface CompanyIntel {
  account: string;
  generated_at: string;
  crm: {
    connected: boolean;
    matched: boolean;
    confidence: "exact" | "strong" | "weak" | "override" | "none";
    reason?: string;
    company?: {
      id: string;
      name: string;
      domain: string | null;
      industry: string | null;
      lifecycleStage: string | null;
      employees: string | null;
      hubspotUrl: string;
    };
    owner?: { name: string; email: string } | null;
    deals: CrmDeal[];
    activities: CrmActivity[];
    contacts?: CrmContact[];
    dealsByVia?: Record<DealVia, number>;
  };
  research: {
    found: boolean;
    industry: string;
    what_they_do: string;
    recent_news: Cited[];
    pain_signals: Cited[];
    relationship_summary: string;
    blended_next_action: string;
    sources: { title: string; url: string; snippet: string; score?: number }[];
  };
  blended_next_action: string;
}
export interface CompanyIntelArtifact {
  meta: Record<string, unknown>;
  intel: Record<string, CompanyIntel>;
}

// ---- Phase 6 Call Transcript Intelligence (from ai-backend/out → transcripts_by_account.json) ----
export interface CallSummary {
  id: string;
  title: string;
  date: string | null;
  call_type: "AE" | "CSM";
  sentiment: "positive" | "neutral" | "negative" | "mixed";
  summary: string;
  outcome: string;
  objections: string[];
  competitors: string[];
  team_reps: string[];
}
export interface TranscriptsByAccountArtifact {
  meta: Record<string, unknown>;
  byAccount: Record<string, CallSummary[]>;
}

// ---- Sentiment Score (how the relationship FEELS, from call transcripts + HubSpot notes/emails/calls) ----
export type SentimentBand = "Positive" | "Neutral" | "Negative" | "No signal";
export interface SentimentScore {
  score: number | null; // 0-100; null when there's no call/CRM signal
  band: SentimentBand;
  summary?: string; // plain-English recap of the relationship (calls + HubSpot)
  sources: { calls: number; crm_activities: number };
}
export interface SentimentScoresArtifact {
  meta: Record<string, unknown>;
  scores: Record<string, SentimentScore>;
}

// ---- Ongoing Deals by pipeline (Command Center §1 — HubSpot SmartAlloc/Nova/Vantage pipelines) ----
export type PlayKey = "SmartAlloc" | "Nova" | "Vantage";
export type StakeholderTier = "C-suite" | "Head" | "Normal" | "Unknown";
// Stakeholder Intelligence Score: NATURE (disposition, from calls + CRM) × POSITION (title seniority).
export type StakeholderNature = "champion" | "positive" | "neutral" | "negative" | "detractor";
export type StakeholderPosition = "top" | "mid" | "low";
export type StakeholderConfidence = "high" | "medium" | "low";
export interface StakeholderEvidence {
  point: string; // what this evidence signals about the person
  quote: string; // the verbatim line they said / that was written about them
  source: "call" | "email" | "note" | "meeting" | "title";
}
export interface DealContact {
  name: string;
  title: string | null;
  email: string | null;
  hubspotUrl?: string;
  position: StakeholderPosition; // top = C-suite/founder, mid = head/director/VP, low = manager/IC
  positionLabel: string; // "Top level" | "Mid level" | "Low level"
  nature: StakeholderNature;
  disposition: number; // 0-100 continuous read of their stance toward ShipSense (50 = neutral)
  natureScore: number; // 0-100 combined intelligence score = disposition × position influence
  confidence: StakeholderConfidence; // how much real signal backed the read
  analysis: string; // deep read of where this person stands and why
  evidence: StakeholderEvidence[]; // the specific quotes/notes/actions behind the score
  hasContext: boolean; // false = no call/CRM signal, scored neutral on position only
}
export interface DealCall {
  id: string;
  title: string;
  date: string | null;
  call_type: "AE" | "CSM";
  sentiment: "positive" | "neutral" | "negative" | "mixed";
  summary: string;
  outcome: string;
  objections: string[];
  next_steps: string[];
  competitors: string[];
}
export interface ConvFactors {
  stage: number; // HubSpot stage probability (0-1) baseline
  sentiment: number; // ± nudge
  stakeholder: number;
  recency: number;
  age: number;
}
export interface PipelineDeal {
  id: string;
  name: string;
  company: string;
  stage: string;
  stageProbability: number; // 0-1
  amount: number | null;
  currency: string | null;
  closeDate: string | null;
  createDate: string | null;
  lastActivity: string | null; // ISO of most recent activity
  owner: string | null;
  contacts: DealContact[];
  stakeholderTier: StakeholderTier; // legacy aggregate tier (kept for back-compat)
  stakeholderScore: number | null; // AVERAGE intelligence score across contacts (table view); null if none
  prioritize: { name: string; reason: "Leverage" | "Win over" | "Engage" } | null; // whom to focus on
  accountMatch: string | null; // matched engine account (non-null = a deal exists for this whitespace account)
  sentiment: SentimentBand;
  sentimentRationale?: string;
  summary?: string; // plain-English recap of the deal (transcripts + HubSpot activity)
  activitySummary?: string; // recent HubSpot emails/notes/meetings, summarized into one block
  convProbability: number; // 0-100 (deterministic, explainable)
  convFactors: ConvFactors;
  calls: DealCall[]; // insights from the matched account's call transcripts
  activityCount: number; // # HubSpot activities (folded into the summary, not listed raw)
  hubspotUrl?: string;
}
export interface DealsByPipelineArtifact {
  meta: { generated_at: string; counts: Record<string, number> };
  byPlay: Record<PlayKey, PipelineDeal[]>;
}

export interface RunRecord {
  kind: string;
  month: string;
  n_generated: number;
  n_cached: number;
  n_fallback: number;
  model: string | null;
  est_tokens: { input: number; output: number };
  est_cost_usd: number;
  failures: number;
  started_at: string;
  finished_at: string;
}

// The three strategic headline plays.
export const STRATEGIC_PLAY_IDS = ["vantage", "vantage_module", "smartalloc", "nova", "nova_scaleup"] as const;
export type StrategicPlayId = (typeof STRATEGIC_PLAY_IDS)[number];

// Map any play id to the headline product it belongs to.
export const PLAY_PRODUCT: Record<string, "Vantage" | "SmartAlloc" | "Nova"> = {
  vantage: "Vantage",
  vantage_module: "Vantage",
  smartalloc: "SmartAlloc",
  nova: "Nova",
  nova_scaleup: "Nova",
};

export const PLAY_LABEL: Record<string, string> = {
  vantage: "Control Tower Vantage",
  vantage_module: "Vantage module expansion",
  smartalloc: "Recommendation → SmartAlloc",
  nova: "NDR → Nova",
  nova_scaleup: "Nova scale-up",
  edd_ds: "EDD → EDD DS",
  returns_ui: "Returns UI",
  exchanges_ui: "Exchanges UI",
  refund_automation: "Refund Automation",
  whatsapp: "WhatsApp cross-sell",
  cp_gateway: "ShipSense Gateway",
  edit_order: "Edit Order App",
  marketing_tool: "Marketing Tool",
  pod_ai: "POD AI",
  reporting_api: "Reporting API",
  npr: "NPR (reverse Nova)",
  nps_v2: "NPS V2 upgrade",
  serviceability_upgrade: "Serviceability upgrade",
};
