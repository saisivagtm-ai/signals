import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useData, useWork, useInProgressMap, useOwnerMap, PICK_OWNERS, productStatusKey, dealAccountsByPlay, resolveWhitespaceStatus } from "../store";
import { Card, SentimentBandPill, FeatureStateBadge, MomentumChip, PlayBadge, ReadinessPill, ScoreBar, SectionTitle, ValueBandPill, WhitespaceStatusPill } from "../components/ui";
import { CompareBars, DecompositionBar, TrendChart } from "../components/charts";
import { compactNum, fullNum, keySignal } from "../lib/format";
import { accountVsTierAvg, peerAccounts } from "../lib/selectors";
import { FEATURE_STATE, playColor, type FeatureState } from "../lib/theme";
import { PLAY_LABEL, PLAY_PRODUCT } from "../types";
import type { Account, CompanyIntel, FeatureFacts, Play, PlayKey } from "../types";

// Deterministic rule-text brief (the fallback the AI layer will later replace/augment).
function ruleTextBrief(a: Account): string {
  const s = a.scoring;
  const strat = s.plays.filter((p) => p.kind === "strategic");
  const open = strat.length
    ? strat.map((p) => `${PLAY_LABEL[p.id] ?? p.id} (${keySignal(p.signal) || p.benefit_basis})`).join("; ")
    : "no open strategic plays";
  const risks = s.risks.length ? ` Watch: ${s.risks.join(", ")}.` : "";
  return `${a.account} is a ${a.scale_tier}-tier account (Expansion Score ${s.expansion_score}, rank #${s.rank_portfolio}, ${s.value_band} value, ${s.readiness}). It uses ${a.breadth} features. Open strategic whitespace: ${open}.${risks} Recommended next step: lead with ${PLAY_LABEL[s.plays[0]?.id] ?? "the top play"} — ${s.plays[0]?.benefit_basis ?? ""}.`;
}

export function Account360() {
  const { name } = useParams();
  const navigate = useNavigate();
  const byName = useData((s) => s.byName);
  const accounts = useData((s) => s.accounts);
  const insights = useData((s) => s.insights);
  const regenerate = useData((s) => s.regenerate);
  const companyIntel = useData((s) => s.companyIntel);
  const loadIntel = useData((s) => s.loadIntel);
  const sentimentScores = useData((s) => s.sentimentScores);
  const dealsByPlay = useData((s) => s.dealsByPlay);
  const pickWhitespace = useData((s) => s.pickWhitespace);
  const unpickWhitespace = useData((s) => s.unpickWhitespace);
  const inProgressByKey = useInProgressMap();
  const pickOwnerByKey = useOwnerMap();
  const { notesByAccount, setNote } = useWork();
  const [regenState, setRegenState] = useState<{ busy: boolean; ok?: boolean; msg?: string }>({ busy: false });
  const a = name ? byName[decodeURIComponent(name)] : undefined;
  const insight = a ? insights[a.account] : undefined;
  const intel = a ? companyIntel[a.account] : undefined;
  const dealAccounts = useMemo(() => dealAccountsByPlay(dealsByPlay), [dealsByPlay]);

  const benchmark = useMemo(() => (a ? accountVsTierAvg(accounts, a) : []), [accounts, a]);
  const peers = useMemo(() => (a ? peerAccounts(accounts, a) : []), [accounts, a]);

  const trendFeatures = useMemo(() => {
    if (!a) return [];
    // ALL modules the company actually uses (adopted, with a series and volume) — not just the top 6.
    return Object.entries(a.features)
      .filter(([k, f]) => f.adopted && a.series[k]?.length && f.volume_sum > 0)
      .sort(([, x], [, y]) => y.volume_sum - x.volume_sum)
      .map(([k, f]) => ({ key: k, f }));
  }, [a]);

  if (!a) return <Card className="text-sm text-ink-mute">Account not found. <Link className="underline" to="/explorer">Back to Explorer</Link>.</Card>;

  const top3 = a.scoring.plays.slice(0, 3);
  const pitchById: Record<string, string> = {};
  for (const p of insight?.plays ?? []) pitchById[p.name] = p.pitch;
  const briefText = insight?.brief ?? ruleTextBrief(a);
  const isAI = insight?.provenance === "ai";

  async function onRegenerate() {
    if (!a) return;
    setRegenState({ busy: true });
    const r = await regenerate(a.account);
    setRegenState({ busy: false, ok: r.ok, msg: r.ok ? "Regenerated." : r.error });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* Go back in history (not a fresh /explorer navigation) so the Explorer's filters —
              persisted in its URL — are restored exactly as left, not reset to empty. */}
          <button type="button" onClick={() => navigate(-1)} className="text-sm text-ink-mute hover:underline">← Back</button>
          <h1 className="text-xl font-semibold tracking-tight">{a.account}</h1>
          <span className="pill bg-slate-100 text-ink-soft">{a.scale_tier}</span>
          <ValueBandPill band={a.scoring.value_band} />
          <ReadinessPill r={a.scoring.readiness} />
        </div>
        <div className="flex items-center gap-5">
          <div className="text-right">
            <div className="text-xs text-ink-mute">Expansion Score · rank #{a.scoring.rank_portfolio} (tier #{a.scoring.rank_segment})</div>
            <ScoreBar score={a.scoring.expansion_score} width={150} />
          </div>
          {(() => {
            const ctx = sentimentScores[a.account];
            return (
              <div className="text-right">
                <div className="flex items-center justify-end gap-1.5 text-xs text-ink-mute">
                  Sentiment {ctx && <SentimentBandPill band={ctx.band} />}
                </div>
                <ScoreBar score={ctx?.score ?? 0} width={150} />
              </div>
            );
          })()}
        </div>
      </div>

      {/* Account directory — ground-truth CSM/Support/Category from the account directory sheet */}
      <Card>
        <SectionTitle hint="account directory — CSM, support, category, domain">Account info</SectionTitle>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div>
            <span className="text-ink-mute">Domain: </span>
            {a.domain ? (
              <a href={`https://${a.domain}`} target="_blank" rel="noreferrer" className="text-ink hover:underline">{a.domain}</a>
            ) : (
              <span className="text-ink-soft">—</span>
            )}
          </div>
          <div><span className="text-ink-mute">CSM: </span><span className="pill bg-slate-100 text-ink-soft">{a.csm}</span></div>
          <div><span className="text-ink-mute">Support POC: </span><span className="pill bg-slate-100 text-ink-soft">{a.support_poc}</span></div>
          <div>
            <span className="text-ink-mute">Category: </span>
            {a.category ? <span className="pill bg-slate-100 text-ink-soft">{a.category}</span> : <span className="text-ink-soft">—</span>}
          </div>
          <div>
            <span className="text-ink-mute">Sub Category: </span>
            {a.sub_category ? <span className="pill bg-slate-100 text-ink-soft">{a.sub_category}</span> : <span className="text-ink-soft">—</span>}
          </div>
        </div>
      </Card>

      {/* Shipment & logistics — ground truth from the Master Data Sheet (additive, not scored).
          `logistics` can be absent entirely on a stale data source (e.g. a backend bundle built
          before this field existed) — fall back to an all-null shape rather than crash. */}
      <Card>
        <SectionTitle hint="ground truth — shipments, COD/prepaid, RTO, NDR, TAT, courier partners">Shipment &amp; Logistics</SectionTitle>
        {(() => {
          const l = a.logistics ?? {
            total_shipments: null, cod_shipments: null, cod_pct: null, prepaid_shipments: null, prepaid_pct: null,
            avg_delivery_tat_days: null, rto_marked_count: null, rto_pct: null, rto_delivered_count: null,
            total_ndr_count: null, num_courier_partners: null, courier_partners: [],
          };
          if (l.total_shipments == null) return <div className="text-sm text-ink-mute">No shipment data for this account.</div>;
          return (
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div><span className="text-ink-mute">Total shipments: </span><span className="font-medium tabular-nums">{l.total_shipments.toLocaleString()}</span></div>
              <div>
                <span className="text-ink-mute">COD: </span>
                <span className="tabular-nums">{l.cod_shipments?.toLocaleString() ?? "—"}</span>
                {l.cod_pct != null && <span className="text-ink-soft"> ({l.cod_pct}%)</span>}
              </div>
              <div>
                <span className="text-ink-mute">Prepaid: </span>
                <span className="tabular-nums">{l.prepaid_shipments?.toLocaleString() ?? "—"}</span>
                {l.prepaid_pct != null && <span className="text-ink-soft"> ({l.prepaid_pct}%)</span>}
              </div>
              <div><span className="text-ink-mute">Avg delivery TAT: </span><span className="tabular-nums">{l.avg_delivery_tat_days ?? "—"} days</span></div>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div>
                <span className="text-ink-mute">RTO marked: </span>
                <span className="tabular-nums">{l.rto_marked_count?.toLocaleString() ?? "—"}</span>
                {l.rto_pct != null && <span className="text-ink-soft"> ({l.rto_pct}%)</span>}
              </div>
              <div><span className="text-ink-mute">RTO delivered: </span><span className="tabular-nums">{l.rto_delivered_count?.toLocaleString() ?? "—"}</span></div>
              <div><span className="text-ink-mute">Total NDR: </span><span className="tabular-nums">{l.total_ndr_count?.toLocaleString() ?? "—"}</span></div>
              <div><span className="text-ink-mute">Courier partners: </span><span className="tabular-nums">{l.num_courier_partners ?? "—"}</span></div>
            </div>
            {l.courier_partners.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {l.courier_partners.map((p) => (
                  <span key={p} className="pill bg-slate-100 text-ink-soft">{p}</span>
                ))}
              </div>
            )}
            <p className="text-[11px] text-ink-mute">Figures are a trailing 30-day average; more history will be added in a later push.</p>
          </div>
          );
        })()}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left: plays + matrix + trends */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <SectionTitle hint="top 3 — rule + the numbers that fired it">Recommended plays</SectionTitle>
            <div className="space-y-3">
              {top3.map((p) => (
                <PlayCard
                  key={p.id}
                  play={p}
                  pitch={pitchById[p.id]}
                  account={a.account}
                  dealAccounts={dealAccounts}
                  inProgressByKey={inProgressByKey}
                  pickOwnerByKey={pickOwnerByKey}
                  onPick={pickWhitespace}
                  onUnpick={unpickWhitespace}
                />
              ))}
            </div>
          </Card>

          <Card>
            <SectionTitle hint="used · whitespace · decaying — partial June dashed">Adoption matrix</SectionTitle>
            <AdoptionMatrix account={a} />
          </Card>

          <Card>
            <SectionTitle hint="every module the company uses · complete months solid · partial dashed/greyed">Usage trends</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {trendFeatures.map(({ key, f }) => (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium">{f.name}</span>
                    <MomentumChip m={f.momentum} />
                  </div>
                  <TrendChart points={a.series[key]} color={playColor(key)} height={150} />
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right: score, AI brief, risks, notes, external */}
        <div className="space-y-4">
          <Card>
            <SectionTitle hint="why this score">Score decomposition</SectionTitle>
            <DecompositionBar d={a.scoring.decomposition} />
          </Card>

          {(() => {
            const ctx = sentimentScores[a.account];
            if (!ctx || ctx.score == null) return null;
            return (
              <Card>
                <SectionTitle hint="how the relationship feels — read from call transcripts + HubSpot notes/emails/calls">
                  Sentiment · {ctx.score} <SentimentBandPill band={ctx.band} />
                </SectionTitle>
                {ctx.summary ? (
                  <p className="text-sm leading-relaxed text-ink-soft">{ctx.summary}</p>
                ) : (
                  <p className="text-sm text-ink-mute">No summary available.</p>
                )}
                <p className="mt-2 text-[11px] text-ink-mute">
                  from {ctx.sources.calls} call{ctx.sources.calls === 1 ? "" : "s"}
                  {ctx.sources.crm_activities ? ` + ${ctx.sources.crm_activities} CRM note${ctx.sources.crm_activities === 1 ? "" : "s"}` : ""}
                </p>
              </Card>
            );
          })()}

          <Card>
            <SectionTitle hint={`vs ${a.scale_tier} avg`}>Benchmark vs tier</SectionTitle>
            <CompareBars rows={benchmark} />
            <p className="mt-2 text-[11px] text-ink-mute">Bar = this account · tick = tier average · ▲▼ = difference vs tier.</p>
          </Card>

          {peers.length > 0 && (
            <Card>
              <SectionTitle hint={`closest ${a.scale_tier}-tier accounts by score`}>Similar accounts</SectionTitle>
              <div className="space-y-1">
                {peers.map((p) => (
                  <Link key={p.account} to={`/account/${encodeURIComponent(p.account)}`} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-50">
                    <span className="flex-1 truncate font-medium">{p.account}</span>
                    <ValueBandPill band={p.scoring.value_band} />
                    <span className="w-7 text-right text-xs font-semibold tabular-nums">{p.scoring.expansion_score}</span>
                  </Link>
                ))}
              </div>
            </Card>
          )}

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SectionTitle>AI Account Brief</SectionTitle>
                <span className={`pill ${isAI ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                  {isAI ? `AI · ${insight?.model ?? ""}` : "rule-text"}
                </span>
              </div>
              <button className="btn text-xs" onClick={onRegenerate} disabled={regenState.busy}>
                {regenState.busy ? "Regenerating…" : "↻ Regenerate"}
              </button>
            </div>
            <p className="text-sm leading-relaxed text-ink-soft">{briefText}</p>
            {regenState.msg && <p className={`mt-2 text-[11px] ${regenState.ok ? "note-ok" : "note-bad"}`}>{regenState.msg}</p>}
            <p className="mt-2 text-[11px] text-ink-mute">
              {isAI
                ? "AI-style narration grounded in the engine's numbers (pre-generated for this demo)."
                : "Deterministic rule-text generated by the scoring engine."}
            </p>
          </Card>

          {a.scoring.risks.length > 0 && (
            <Card>
              <SectionTitle>Risk flags</SectionTitle>
              <div className="flex flex-wrap gap-2">
                {a.scoring.risks.map((r) => <span key={r} className="pill bg-rose-100 text-rose-700">{r.replace(/_/g, " ")}</span>)}
              </div>
            </Card>
          )}

          <Card>
            <SectionTitle>Notes</SectionTitle>
            <textarea
              className="input min-h-[80px] w-full"
              placeholder="Call notes, next steps…"
              value={notesByAccount[a.account] ?? ""}
              onChange={(e) => setNote(a.account, e.target.value)}
            />
          </Card>

          <ExternalIntelligence account={a.account} intel={intel} onLoad={loadIntel} />
        </div>
      </div>
    </div>
  );
}

function PlayCard({
  play,
  pitch,
  account,
  dealAccounts,
  inProgressByKey,
  pickOwnerByKey,
  onPick,
  onUnpick,
}: {
  play: Play;
  pitch?: string;
  account: string;
  dealAccounts: Record<PlayKey, Set<string>>;
  inProgressByKey: Record<string, true>;
  pickOwnerByKey: Record<string, string>;
  onPick: (account: string, playKey: string, owner: string) => void;
  onUnpick: (account: string, playKey: string) => void;
}) {
  const strategic = play.kind === "strategic";
  // Strategic plays key off their CRM product (SmartAlloc/Nova/Vantage); secondary plays (no deal pipeline)
  // key off their own id — every play is pickable.
  const key = (PLAY_PRODUCT[play.id] as PlayKey | undefined) ?? play.id;
  const status = resolveWhitespaceStatus(account, key, dealAccounts, inProgressByKey);
  const owner = pickOwnerByKey[productStatusKey(account, key)];
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="flex items-center justify-between">
        <PlayBadge id={play.id} />
        <span className="text-xs text-ink-mute">{strategic ? "Strategic" : "Secondary"}</span>
      </div>
      <p className="mt-2 text-sm text-ink-soft">{play.rationale}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {Object.entries(play.signal).map(([k, v]) => (
          <span key={k} className="pill bg-slate-100 text-ink-soft">
            {k.replace(/_/g, " ")}: <span className="font-semibold">{typeof v === "number" ? fullNum(v) : String(v)}</span>
          </span>
        ))}
      </div>
      <div className="mt-2 text-xs text-ink-mute">Benefit basis: {play.benefit_basis}</div>
      {pitch && (
        <div className="mt-2 rounded-md bg-slate-50 p-2 text-xs text-ink-soft">
          <span className="font-medium text-ink-mute">Pitch:</span> {pitch}
        </div>
      )}
      <div className="mt-2 flex items-center gap-1.5">
        <WhitespaceStatusPill status={status} />
        {status === "Deal created" ? null : status === "In progress" ? (
          <>
            <span className="text-[11px] text-ink-mute">{owner || "—"}</span>
            <button className="text-xs text-ink-mute hover:underline" title="Unmark in progress" onClick={() => onUnpick(account, key)}>↺ unpick</button>
          </>
        ) : (
          <select
            className="input py-0.5 text-xs"
            value=""
            title="Pick this whitespace and assign an owner"
            onChange={(e) => e.target.value && onPick(account, key, e.target.value)}
          >
            <option value="">+ pick this whitespace</option>
            {PICK_OWNERS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        )}
      </div>
    </div>
  );
}

function featState(f: FeatureFacts): FeatureState {
  if (!f.adopted) return "whitespace";
  if (f.momentum === "Declining") return "decaying";
  if (f.momentum === "Growing") return "growing";
  return "used";
}

function groupFeatures(account: Account, billingSignal: boolean): Record<string, [string, FeatureFacts][]> {
  const g: Record<string, [string, FeatureFacts][]> = {};
  for (const [k, f] of Object.entries(account.features)) {
    if (Boolean(f.billing_signal) !== billingSignal) continue;
    (g[f.group] ??= []).push([k, f]);
  }
  return g;
}

function FeatureGrid({ groups, muted }: { groups: Record<string, [string, FeatureFacts][]>; muted?: boolean }) {
  return (
    <div className="space-y-3">
      {Object.entries(groups).map(([group, feats]) => (
        <div key={group}>
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-mute">{group.replace(/_/g, " ")}</div>
          <div className="flex flex-wrap gap-1.5">
            {feats.map(([k, f]) => {
              const st = featState(f);
              return (
                <span key={k} className={`pill ${FEATURE_STATE[st].pill}${muted ? " opacity-70 text-[10px]" : ""}`} title={`${f.name} — ${FEATURE_STATE[st].label}${f.adopted ? ` · ${compactNum(f.volume_sum)} · ${f.momentum}` : ""}`}>
                  {f.star && <span aria-hidden>★</span>}
                  {f.name}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function AdoptionMatrix({ account }: { account: Account }) {
  const productGroups = useMemo(() => groupFeatures(account, false), [account]);
  const billingGroups = useMemo(() => groupFeatures(account, true), [account]);
  return (
    <div className="space-y-3">
      <FeatureGrid groups={productGroups} />
      {Object.keys(billingGroups).length > 0 && (
        <div>
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Billing signal detail</div>
          <FeatureGrid groups={billingGroups} muted />
        </div>
      )}
      <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-ink-mute">
        {(["used", "growing", "decaying", "whitespace"] as FeatureState[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1">
            <FeatureStateBadge state={s} dot /> {FEATURE_STATE[s].label}
          </span>
        ))}
      </div>
    </div>
  );
}

function ProvChip({ kind }: { kind: "usage" | "crm" | "web" }) {
  const cls = kind === "crm" ? "bg-cyan-100 text-cyan-700" : kind === "web" ? "bg-violet-100 text-violet-700" : "bg-emerald-100 text-emerald-700";
  return <span className={`pill ${cls}`}>{kind}</span>;
}

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

// V2 Company Intelligence panel — fills the reserved Account 360 slot. CRM (HubSpot) +
// web research (Tavily), each item source-cited and provenance-tagged. Empty states are
// honest ("No research found" / "CRM not connected") — never inaccurate matter.
function ExternalIntelligence({
  account,
  intel,
  onLoad,
}: {
  account: string;
  intel?: CompanyIntel;
  onLoad: (account: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [state, setState] = useState<{ busy: boolean; msg?: string }>({ busy: false });
  const calls = useData((s) => s.callsByAccount)[account] ?? [];
  async function load() {
    setState({ busy: true });
    const r = await onLoad(account);
    setState({ busy: false, msg: r.ok ? undefined : r.error });
  }

  const crm = intel?.crm;
  const research = intel?.research;
  const deals = crm?.deals ?? [];
  const acts = crm?.activities ?? [];
  const contacts = crm?.contacts ?? [];
  const shownDeals = deals.slice(0, 5);
  const shownActs = acts.slice(0, 6);
  const shownContacts = contacts.slice(0, 4);
  const byVia = crm?.dealsByVia;
  const dealSummary = byVia
    ? [`${deals.length} deal${deals.length === 1 ? "" : "s"}`, byVia.contact ? `${byVia.contact} via contacts` : "", byVia.name ? `${byVia.name} by name` : ""].filter(Boolean).join(" · ")
    : `${deals.length} deal${deals.length === 1 ? "" : "s"}`;

  return (
    <Card>
      <div className="mb-2 flex items-center justify-between gap-2">
        <SectionTitle hint="V2 · HubSpot + web research">External Intelligence</SectionTitle>
        <div className="flex items-center gap-2">
          {intel && (
            <Link to={`/intel/${encodeURIComponent(account)}`} className="btn btn-primary btn-sm">Full view ↗</Link>
          )}
          <button className="btn btn-sm" onClick={load} disabled={state.busy}>
            {state.busy ? "Loading…" : intel ? "↻" : "Load"}
          </button>
        </div>
      </div>

      {!intel ? (
        <p className="text-xs text-ink-mute">
          Pull HubSpot CRM context and web research (industry, what they do, recent news, likely pain
          signals) for {account}. Runs through the backend connectors; shows nothing it can't source.
        </p>
      ) : (
        <div className="space-y-3 text-sm">
          {/* CRM */}
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-mute">
              CRM <ProvChip kind="crm" />
            </div>
            {!crm?.connected ? (
              <p className="text-xs text-ink-mute">CRM not connected.</p>
            ) : (
              <div className="space-y-1">
                {crm.matched && crm.company ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={crm.company.hubspotUrl} target="_blank" rel="noreferrer" className="font-medium text-ink hover:underline">
                      {crm.company.name} ↗
                    </a>
                    <span className="pill bg-slate-100 text-slate-500" title={crm.reason ?? ""}>{crm.confidence} match</span>
                    {crm.company.industry && <span className="text-xs text-ink-mute">{crm.company.industry}</span>}
                    {crm.company.lifecycleStage && <span className="text-xs text-ink-mute">· {crm.company.lifecycleStage}</span>}
                    {crm.owner?.name && <span className="text-xs text-ink-mute">· owner {crm.owner.name}</span>}
                  </div>
                ) : (
                  <p className="text-xs text-ink-mute">
                    {deals.length ? `No company record matched — ${deals.length} deal(s) found by name/contacts.` : "No HubSpot company matched."}
                  </p>
                )}

                {deals.length > 0 && (
                  <>
                    <div className="text-[11px] text-ink-mute">{dealSummary}</div>
                    <ul className="mt-0.5 space-y-0.5">
                      {shownDeals.map((d, i) => (
                        <li key={d.id ?? i} className="text-xs text-ink-soft">
                          {d.hubspotUrl ? (
                            <a href={d.hubspotUrl} target="_blank" rel="noreferrer" className="font-medium text-ink hover:underline">{d.name}</a>
                          ) : (
                            <span className="font-medium">{d.name}</span>
                          )}{" "}
                          · {d.stage}
                          {d.amount != null && (
                            <span className="ml-1 rounded bg-cyan-50 px-1 text-cyan-700">
                              {d.currency ? `${d.currency} ` : ""}
                              {d.amount.toLocaleString("en-IN")} <span className="opacity-60">(CRM)</span>
                            </span>
                          )}
                          {d.closeDate && <span className="text-ink-mute"> · {new Date(d.closeDate).toLocaleDateString()}</span>}
                          {d.via && d.via !== "company" && (
                            <span className={`ml-1 pill ${d.via === "contact" ? "bg-cyan-100 text-cyan-700" : "bg-amber-100 text-amber-700"}`}>
                              {d.via === "contact" ? "via contact" : "by name"}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                    {deals.length > shownDeals.length && (
                      <Link to={`/intel/${encodeURIComponent(account)}`} className="text-[11px] text-indigo-600 hover:underline">
                        +{deals.length - shownDeals.length} more deals — open full view
                      </Link>
                    )}
                  </>
                )}
                {research?.relationship_summary && (
                  <p className="mt-1 rounded-md bg-cyan-50/60 p-2 text-xs text-ink-soft">{research.relationship_summary}</p>
                )}
              </div>
            )}
          </div>

          {/* Contacts */}
          {contacts.length > 0 && (
            <div>
              <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-mute">
                Contacts ({contacts.length}) <ProvChip kind="crm" />
              </div>
              <ul className="space-y-0.5">
                {shownContacts.map((c) => (
                  <li key={c.id} className="text-xs text-ink-soft">
                    <a href={c.hubspotUrl} target="_blank" rel="noreferrer" className="font-medium text-ink hover:underline">{c.name}</a>
                    {c.title && <span className="text-ink-mute"> · {c.title}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recent activity (raw CRM timeline — shown directly, no AI) */}
          {acts.length > 0 && (
            <div>
              <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-mute">
                Recent activity <ProvChip kind="crm" />
              </div>
              <ul className="space-y-1">
                {shownActs.map((act, i) => {
                  const limit = 120;
                  return (
                    <li key={i} className="text-xs">
                      <span className="mr-1 rounded bg-slate-100 px-1 text-[10px] uppercase text-ink-mute">{act.type}</span>
                      {act.hubspotUrl ? (
                        <a href={act.hubspotUrl} target="_blank" rel="noreferrer" className="font-medium text-ink-soft hover:underline">{act.title}</a>
                      ) : (
                        <span className="font-medium text-ink-soft">{act.title}</span>
                      )}
                      {act.timestamp && <span className="text-ink-mute"> · {new Date(act.timestamp).toLocaleDateString()}</span>}
                      {act.snippet && <span className="text-ink-mute"> — {act.snippet.slice(0, limit)}{act.snippet.length > limit ? "…" : ""}</span>}
                    </li>
                  );
                })}
              </ul>
              {acts.length > shownActs.length && (
                <Link to={`/intel/${encodeURIComponent(account)}`} className="text-[11px] text-indigo-600 hover:underline">
                  +{acts.length - shownActs.length} more activities — open full view
                </Link>
              )}
            </div>
          )}

          {/* Research */}
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-mute">
              Web research <ProvChip kind="web" />
            </div>
            {!research?.found ? (
              <p className="text-xs text-ink-mute">No research found.</p>
            ) : (
              <div className="space-y-2">
                {research.what_they_do && (
                  <p className="text-xs text-ink-soft">
                    {research.industry && <span className="font-medium">{research.industry} — </span>}
                    {research.what_they_do}
                  </p>
                )}
                {research.recent_news.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold text-ink-mute">Recent news</div>
                    <ul className="list-disc pl-4 text-xs text-ink-soft">
                      {research.recent_news.map((n, i) => (
                        <li key={i}>
                          {n.claim}{" "}
                          <a href={n.source_url} target="_blank" rel="noreferrer" className="text-violet-600 hover:underline">[{host(n.source_url)}]</a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {research.pain_signals.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold text-ink-mute">Likely pain signals</div>
                    <ul className="list-disc pl-4 text-xs text-ink-soft">
                      {research.pain_signals.map((n, i) => (
                        <li key={i}>
                          {n.claim}{" "}
                          <a href={n.source_url} target="_blank" rel="noreferrer" className="text-violet-600 hover:underline">[{host(n.source_url)}]</a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Blended next action */}
          {intel.blended_next_action && (
            <div className="panel-soft">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-mute">
                Blended next action <ProvChip kind="usage" /> <ProvChip kind="crm" /> <ProvChip kind="web" />
              </div>
              <p className="text-xs text-ink-soft">{intel.blended_next_action}</p>
            </div>
          )}

          {/* Calls (transcripts) */}
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-mute">
              Calls <span className="pill bg-violet-100 text-violet-700">transcripts</span>
            </div>
            {calls.length === 0 ? (
              <p className="text-xs text-ink-mute">No transcripts indexed for this account.</p>
            ) : (
              <ul className="space-y-0.5">
                {calls.slice(0, 4).map((c) => (
                  <li key={c.id} className="text-xs text-ink-soft">
                    <span className="mr-1 rounded bg-slate-100 px-1 text-[10px] uppercase text-ink-mute">{c.call_type}</span>
                    {c.title}
                    {c.date && <span className="text-ink-mute"> · {new Date(c.date).toLocaleDateString()}</span>}
                  </li>
                ))}
                {calls.length > 4 && <li className="text-[11px] text-ink-mute">+{calls.length - 4} more — in full view</li>}
              </ul>
            )}
          </div>

          <Link to={`/intel/${encodeURIComponent(account)}`} className="btn btn-secondary btn-sm w-full justify-center">
            Open full company view ↗
          </Link>
        </div>
      )}
      {state.msg && <p className="mt-2 text-[11px] note-bad">{state.msg}</p>}
    </Card>
  );
}
