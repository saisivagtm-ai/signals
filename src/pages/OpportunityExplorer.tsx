import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  useData,
  useWork,
  useInProgressMap,
  useOwnerMap,
  rowKey,
  productStatusKey,
  PICK_OWNERS,
  WHITESPACE_STATUSES,
  EMPTY_FILTERS,
  dealAccountsByPlay,
  resolveWhitespaceStatus,
  normalizeExplorerFilters,
  filtersToSearchParams,
  searchParamsToFilters,
  filtersEqual,
  filterSummary,
  type ExplorerFilters,
  type WhitespaceStatus,
} from "../store";
import { opportunityRows, type OppRow } from "../lib/selectors";
import { MultiSelect, SentimentBandPill, MomentumChip, PageHeader, PlayBadge, ReadinessPill, ScoreBar, ValueBandPill, WhitespaceStatusPill } from "../components/ui";
import { keySignal, READINESS_ORDER, TIER_ORDER } from "../lib/format";
import { READINESS_HEX } from "../lib/theme";
import { PLAY_LABEL, PLAY_PRODUCT, type Momentum, type PlayKey, type Readiness } from "../types";

const STATUS_RANK: Record<WhitespaceStatus, number> = { "Open whitespace": 0, "In progress": 1, "Deal created": 2 };

const OWNERS = ["Unassigned", ...PICK_OWNERS];
// Key a whitespace pick by its strategic product (SmartAlloc/Nova/Vantage, tied to the CRM deal pipeline)
// when one exists, else by the play's own id (secondary plays — no deal pipeline).
function pickKey(playId: string): string {
  return (PLAY_PRODUCT[playId] as PlayKey | undefined) ?? playId;
}

function rowMomentum(r: OppRow): Momentum {
  const map: Record<string, string> = { smartalloc: "Recommendation", vantage: "Tracking", vantage_module: "Tracking" };
  if (r.play.id === "nova" || r.play.id === "nova_scaleup") return r.account.suites.NDR_suite?.momentum ?? "Stable";
  const fk = map[r.play.id];
  return (fk && r.account.features[fk]?.momentum) || "Stable";
}

export function OpportunityExplorer() {
  const accounts = useData((s) => s.accounts);
  const sentimentScores = useData((s) => s.sentimentScores);
  const dealsByPlay = useData((s) => s.dealsByPlay);
  const ctxScore = (acct: string) => sentimentScores[acct]?.score ?? 0;
  const { savedViews, ownerByRow, setOwner, addView, removeView, recentFilters, addRecentFilter, removeRecentFilter } = useWork();
  const inProgressByKey = useInProgressMap();
  const pickOwnerByKey = useOwnerMap();
  const pickWhitespace = useData((s) => s.pickWhitespace);
  const unpickWhitespace = useData((s) => s.unpickWhitespace);
  const dealAccounts = useMemo(() => dealAccountsByPlay(dealsByPlay), [dealsByPlay]);
  // Whitespace status per row — every play is pickable now: strategic plays resolve against their
  // CRM deal pipeline, secondary plays (no pipeline) can only ever be "In progress" or "Open".
  const rowStatus = (r: OppRow): WhitespaceStatus => resolveWhitespaceStatus(r.account.account, pickKey(r.play.id), dealAccounts, inProgressByKey);
  const [params, setSearchParams] = useSearchParams();
  // Filters live in the URL (not just component state) — so browser back/forward, and
  // navigating to Account 360 and back, restores exactly what was selected instead of
  // resetting to empty. Initialize once from whatever's already in the URL on mount.
  const [filters, setFilters] = useState<ExplorerFilters>(() => searchParamsToFilters(params));
  const [sorting, setSorting] = useState<SortingState>([{ id: "score", desc: true }]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [bulkOwner, setBulkOwner] = useState(OWNERS[1]);

  // Keep the URL in sync as filters change (replace, not push — filter tweaks shouldn't pile
  // up browser-history entries).
  useEffect(() => {
    setSearchParams(filtersToSearchParams(filters), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  // Auto-track "recent filters" — once the user pauses on a non-empty filter set for a beat,
  // remember it in the sidebar (deduped against what's already there) so it can be reapplied later.
  useEffect(() => {
    if (filtersEqual(filters, EMPTY_FILTERS)) return;
    const t = setTimeout(() => addRecentFilter(filters), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  function saveCurrentView() {
    const name = window.prompt("Name this saved filter set:");
    if (!name) return;
    addView({ id: `custom-${crypto.randomUUID()}`, name, filters });
  }

  const allRows = useMemo(() => opportunityRows(accounts), [accounts]);

  // Ground-truth account directory options — derived from the loaded accounts, not hardcoded
  // (Category has ~50 distinct values, Sub Category 130+, so these can't be a fixed enum).
  const categories = useMemo(() => [...new Set(accounts.map((a) => a.category).filter(Boolean))].sort(), [accounts]);
  const subCategoriesByCategory = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    for (const a of accounts) {
      if (!a.category || !a.sub_category) continue;
      (map[a.category] ??= new Set()).add(a.sub_category);
    }
    const out: Record<string, string[]> = {};
    for (const [cat, set] of Object.entries(map)) out[cat] = [...set].sort();
    return out;
  }, [accounts]);
  const subCategoryOptions = useMemo(() => {
    if (!filters.category.length) return [...new Set(accounts.map((a) => a.sub_category).filter(Boolean))].sort();
    return [...new Set(filters.category.flatMap((c) => subCategoriesByCategory[c] ?? []))].sort();
  }, [accounts, filters.category, subCategoriesByCategory]);
  const csmOptions = useMemo(() => [...new Set(accounts.map((a) => a.csm))].sort(), [accounts]);
  const supportPocOptions = useMemo(() => [...new Set(accounts.map((a) => a.support_poc))].sort(), [accounts]);
  const ownerOptions = OWNERS;

  const rows = useMemo(() => {
    return allRows.filter((r) => {
      const a = r.account;
      const f = filters;
      if (f.search && !a.account.toLowerCase().includes(f.search.toLowerCase())) return false;
      if (f.play.length && !f.play.includes(r.play.id)) return false;
      if (f.strategicOnly && !r.isStrategic) return false;
      if (f.tier.length && !f.tier.includes(a.scale_tier)) return false;
      if (f.readiness.length && !f.readiness.includes(a.scoring.readiness)) return false;
      if (f.momentum.length && !f.momentum.includes(rowMomentum(r))) return false;
      if (f.status.length && !f.status.includes(rowStatus(r))) return false;
      if (f.owner.length && !f.owner.includes(ownerByRow[rowKey(a.account, r.play.id)] ?? "Unassigned")) return false;
      if (f.category.length && !f.category.includes(a.category)) return false;
      if (f.subCategory.length && !f.subCategory.includes(a.sub_category)) return false;
      if (f.csm.length && !f.csm.includes(a.csm)) return false;
      if (f.supportPoc.length && !f.supportPoc.includes(a.support_poc)) return false;
      if ((r.play.play_score ?? 0) < f.minScore) return false;
      if (ctxScore(a.account) < f.minSentimentScore) return false;
      if ((a.logistics?.total_shipments ?? 0) < f.minShipments) return false;
      return true;
    });
  }, [allRows, filters, dealAccounts, inProgressByKey, ownerByRow, sentimentScores]);

  const columns = useMemo<ColumnDef<OppRow>[]>(
    () => [
      {
        id: "sel",
        header: () => null,
        cell: ({ row }) => {
          const k = rowKey(row.original.account.account, row.original.play.id);
          return <input type="checkbox" checked={!!selected[k]} onChange={(e) => setSelected((s) => ({ ...s, [k]: e.target.checked }))} />;
        },
      },
      {
        id: "account",
        header: "Account",
        accessorFn: (r) => r.account.account,
        cell: ({ row }) => (
          <Link to={`/account/${encodeURIComponent(row.original.account.account)}`} className="font-medium text-ink hover:underline">
            {row.original.account.account}
          </Link>
        ),
      },
      { id: "tier", header: "Tier", accessorFn: (r) => r.account.scale_tier, cell: ({ getValue }) => <span className="text-ink-soft">{getValue<string>()}</span> },
      {
        id: "category",
        header: "Category",
        accessorFn: (r) => r.account.category,
        cell: ({ row }) => {
          const a = row.original.account;
          return a.category ? (
            <span className="text-ink-soft" title={a.sub_category || undefined}>{a.category}</span>
          ) : (
            <span className="text-ink-mute">—</span>
          );
        },
      },
      {
        id: "subCategory",
        header: "Sub Category",
        accessorFn: (r) => r.account.sub_category,
        cell: ({ getValue }) => {
          const v = getValue<string>();
          return v ? <span className="text-ink-soft">{v}</span> : <span className="text-ink-mute">—</span>;
        },
      },
      {
        id: "csm",
        header: "CSM",
        accessorFn: (r) => r.account.csm,
        cell: ({ getValue }) => <span className="text-ink-soft">{getValue<string>()}</span>,
      },
      {
        id: "supportPoc",
        header: "Support POC",
        accessorFn: (r) => r.account.support_poc,
        cell: ({ getValue }) => <span className="text-ink-soft">{getValue<string>()}</span>,
      },
      {
        id: "domain",
        header: "Domain",
        accessorFn: (r) => r.account.domain ?? "",
        enableSorting: false,
        cell: ({ row }) => {
          const d = row.original.account.domain;
          return d ? (
            <a href={`https://${d}`} target="_blank" rel="noreferrer" className="text-ink-soft hover:underline">{d}</a>
          ) : (
            <span className="text-ink-mute">—</span>
          );
        },
      },
      { id: "play", header: "Play", accessorFn: (r) => r.play.id, cell: ({ row }) => <PlayBadge id={row.original.play.id} /> },
      { id: "score", header: "Score", accessorFn: (r) => r.play.play_score ?? 0, cell: ({ getValue }) => <ScoreBar score={getValue<number>()} width={70} /> },
      {
        id: "shipments",
        header: "Total shipments",
        accessorFn: (r) => r.account.logistics?.total_shipments ?? 0,
        cell: ({ getValue }) => {
          const v = getValue<number>();
          return v ? <span className="tabular-nums text-ink-soft">{v.toLocaleString()}</span> : <span className="text-ink-mute">—</span>;
        },
      },
      {
        id: "sentiment",
        header: "Sentiment",
        accessorFn: (r) => ctxScore(r.account.account),
        cell: ({ row }) => {
          const c = sentimentScores[row.original.account.account];
          return c && c.score != null ? (
            <div className="flex items-center gap-1.5" title={`${c.band} · ${c.sources.calls} calls${c.sources.crm_activities ? ` + ${c.sources.crm_activities} CRM notes` : ""}${c.summary ? `\n\n${c.summary}` : ""}`}>
              <ScoreBar score={c.score} width={56} />
              <SentimentBandPill band={c.band} />
            </div>
          ) : (
            <span className="text-xs text-ink-mute">—</span>
          );
        },
      },
      { id: "value", header: "Value", accessorFn: (r) => r.account.scoring.value_band, cell: ({ row }) => <ValueBandPill band={row.original.account.scoring.value_band} /> },
      { id: "signal", header: "Key signal", enableSorting: false, cell: ({ row }) => <span className="text-xs text-ink-soft">{keySignal(row.original.play.signal) || row.original.play.benefit_basis}</span> },
      { id: "momentum", header: "Momentum", accessorFn: (r) => rowMomentum(r), cell: ({ row }) => <MomentumChip m={rowMomentum(row.original)} /> },
      { id: "readiness", header: "Readiness", accessorFn: (r) => r.account.scoring.readiness, cell: ({ row }) => <ReadinessPill r={row.original.account.scoring.readiness} /> },
      {
        id: "status",
        header: "Status",
        accessorFn: (r) => STATUS_RANK[rowStatus(r)],
        cell: ({ row }) => {
          const r = row.original;
          const key = pickKey(r.play.id);
          const status = rowStatus(r);
          const owner = pickOwnerByKey[productStatusKey(r.account.account, key)];
          return (
            <div className="flex items-center gap-1.5">
              <WhitespaceStatusPill status={status} />
              {status === "Deal created" ? null : status === "In progress" ? (
                <>
                  <span className="text-[11px] text-ink-mute">{owner || "—"}</span>
                  <button className="text-xs text-ink-mute hover:underline" title="Unmark in progress" onClick={() => unpickWhitespace(r.account.account, key)}>↺</button>
                </>
              ) : (
                <select
                  className="input py-0.5 text-xs"
                  value=""
                  title="Pick this whitespace and assign an owner"
                  onChange={(e) => e.target.value && pickWhitespace(r.account.account, key, e.target.value)}
                >
                  <option value="">+ pick</option>
                  {PICK_OWNERS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              )}
            </div>
          );
        },
      },
    ],
    [selected, ownerByRow, setOwner, sentimentScores, dealAccounts, inProgressByKey, pickOwnerByKey, pickWhitespace, unpickWhitespace],
  );

  const table = useReactTable({ data: rows, columns, state: { sorting }, onSortingChange: setSorting, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel() });

  const selectedKeys = Object.keys(selected).filter((k) => selected[k]);
  function bulkAssign() {
    for (const k of selectedKeys) setOwner(k, bulkOwner); // per-row (account::play), not whole account
  }
  function exportCsv() {
    const header = [
      "account", "domain", "csm", "support_poc", "category", "sub_category", "tier",
      "play", "score", "sentiment_score", "sentiment_band", "value_band", "key_signal",
      "momentum", "readiness", "owner", "status",
      "total_shipments", "cod_shipments", "cod_pct", "prepaid_shipments", "prepaid_pct",
      "avg_delivery_tat_days", "rto_marked_count", "rto_pct", "rto_delivered_count",
      "total_ndr_count", "num_courier_partners", "courier_partners",
      "scale_value", "breadth", "expansion_score", "rank_portfolio", "rank_segment",
      "score_base", "score_scale", "score_whitespace", "score_secondary", "score_momentum", "score_risk_drag",
      "risks", "company_churned", "churned_features",
    ];
    const sortedRows = table.getSortedRowModel().rows.map((row) => row.original);
    const lines = sortedRows.map((r) => {
      const k = rowKey(r.account.account, r.play.id);
      const c = sentimentScores[r.account.account];
      const l = r.account.logistics;
      const s = r.account.scoring;
      return [
        r.account.account, r.account.domain ?? "", r.account.csm, r.account.support_poc, r.account.category, r.account.sub_category, r.account.scale_tier,
        PLAY_LABEL[r.play.id] ?? r.play.id, r.play.play_score ?? 0,
        c?.score ?? "", c?.band ?? "", r.account.scoring.value_band, keySignal(r.play.signal), rowMomentum(r), r.account.scoring.readiness,
        ownerByRow[k] ?? "Unassigned", rowStatus(r),
        l?.total_shipments ?? "", l?.cod_shipments ?? "", l?.cod_pct ?? "", l?.prepaid_shipments ?? "", l?.prepaid_pct ?? "",
        l?.avg_delivery_tat_days ?? "", l?.rto_marked_count ?? "", l?.rto_pct ?? "", l?.rto_delivered_count ?? "",
        l?.total_ndr_count ?? "", l?.num_courier_partners ?? "", (l?.courier_partners ?? []).join("; "),
        r.account.scale_value, r.account.breadth, s.expansion_score, s.rank_portfolio, s.rank_segment,
        s.decomposition.base, s.decomposition.scale, s.decomposition.whitespace, s.decomposition.secondary, s.decomposition.momentum, s.decomposition.risk_drag,
        s.risks.join("; "), r.account.company_churned ?? false, (r.account.churned_features ?? []).join("; "),
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",");
    });
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "opportunities.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const playOptions = useMemo(() => Array.from(new Set(allRows.map((r) => r.play.id))), [allRows]);

  // Compact summary of the CURRENT filtered set (readiness mix + strategic share).
  const summary = useMemo(() => {
    const byReady: Record<string, number> = { "Ready-now": 0, Nurture: 0, "Protect-first": 0 };
    let strategic = 0;
    for (const r of rows) {
      byReady[r.account.scoring.readiness]++;
      if (r.isStrategic) strategic++;
    }
    return { byReady, strategic };
  }, [rows]);

  return (
    <div className="flex items-start gap-4">
      {/* Sidebar — saved & recent filters, per-browser (this device's saved set). */}
      <aside className="sticky top-4 w-64 shrink-0 space-y-4">
        <div className="card p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Saved filters</span>
            <button className="text-xs text-indigo-600 hover:underline" onClick={saveCurrentView}>+ Save current</button>
          </div>
          <div className="space-y-1">
            {savedViews.length === 0 && <div className="text-xs text-ink-mute">None saved yet.</div>}
            {savedViews.map((v) => {
              const isActive = filtersEqual(filters, normalizeExplorerFilters({ ...EMPTY_FILTERS, ...v.filters }));
              return (
                <div key={v.id} className={`group flex items-center gap-1 rounded-md px-2 py-1.5 text-sm ${isActive ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-300" : "hover:bg-slate-100"}`}>
                  <button
                    className="min-w-0 flex-1 truncate text-left"
                    title={filterSummary(v.filters)}
                    onClick={() => setFilters(normalizeExplorerFilters({ ...EMPTY_FILTERS, ...v.filters }))}
                  >
                    {v.name}
                  </button>
                  <button className="shrink-0 text-ink-mute opacity-0 hover:text-rose-600 group-hover:opacity-100" title="Delete" onClick={() => removeView(v.id)}>✕</button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-mute">Recent filters</div>
          <div className="space-y-1">
            {recentFilters.length === 0 && <div className="text-xs text-ink-mute">Filter the table and your recent sets will show up here.</div>}
            {recentFilters.map((rf, i) => {
              const isActive = filtersEqual(filters, rf);
              return (
                <div key={i} className={`group flex items-center gap-1 rounded-md px-2 py-1.5 text-xs ${isActive ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-300" : "hover:bg-slate-100"}`}>
                  <button className="min-w-0 flex-1 truncate text-left" onClick={() => setFilters(normalizeExplorerFilters(rf))}>
                    {filterSummary(rf)}
                  </button>
                  <button className="shrink-0 text-ink-mute opacity-0 hover:text-rose-600 group-hover:opacity-100" title="Remove" onClick={() => removeRecentFilter(i)}>✕</button>
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1 space-y-4">
        <PageHeader
          title="Opportunity Explorer"
          subtitle={`The worklist — one row per account × play. ${rows.length.toLocaleString()} opportunities.`}
          actions={<button className="btn" onClick={exportCsv}>⬇ Export CSV</button>}
        />

        {/* Summary of the filtered set */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="pill bg-slate-100 text-ink-soft">★ {summary.strategic.toLocaleString()} strategic</span>
          {READINESS_ORDER.map((r) => (
            <span key={r} className="pill bg-slate-100 text-ink-soft">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: READINESS_HEX[r as Readiness] }} />
              {summary.byReady[r].toLocaleString()} {r}
            </span>
          ))}
        </div>

        {/* Filters */}
        <div className="card flex flex-wrap items-center gap-2 p-3">
          <input
            className={`input w-48 ${filters.search ? "border-indigo-400 bg-indigo-50 text-indigo-700" : ""}`}
            placeholder="Search account…"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
          />
          <MultiSelect
            label="plays"
            options={playOptions}
            selected={filters.play}
            onChange={(v) => setFilters((f) => ({ ...f, play: v }))}
            formatOption={(p) => PLAY_LABEL[p] ?? p}
          />
          <MultiSelect label="tiers" options={TIER_ORDER} selected={filters.tier} onChange={(v) => setFilters((f) => ({ ...f, tier: v }))} />
          <MultiSelect
            label="readiness"
            options={["Ready-now", "Nurture", "Protect-first"]}
            selected={filters.readiness}
            onChange={(v) => setFilters((f) => ({ ...f, readiness: v }))}
          />
          <MultiSelect
            label="momentum"
            options={["Growing", "Stable", "Declining", "Dormant"]}
            selected={filters.momentum}
            onChange={(v) => setFilters((f) => ({ ...f, momentum: v }))}
          />
          <MultiSelect label="status" options={WHITESPACE_STATUSES} selected={filters.status} onChange={(v) => setFilters((f) => ({ ...f, status: v }))} />
          <MultiSelect label="owners" options={ownerOptions} selected={filters.owner} onChange={(v) => setFilters((f) => ({ ...f, owner: v }))} />
          <MultiSelect
            label="categories"
            options={categories}
            selected={filters.category}
            // Narrowing the category selection can strand a chosen sub-category outside the new set — drop those.
            onChange={(v) => setFilters((f) => ({ ...f, category: v, subCategory: f.subCategory.filter((sc) => (v.length ? v : categories).some((c) => subCategoriesByCategory[c]?.includes(sc))) }))}
          />
          <MultiSelect label="sub categories" options={subCategoryOptions} selected={filters.subCategory} onChange={(v) => setFilters((f) => ({ ...f, subCategory: v }))} />
          <MultiSelect label="CSMs" options={csmOptions} selected={filters.csm} onChange={(v) => setFilters((f) => ({ ...f, csm: v }))} />
          <MultiSelect label="support POCs" options={supportPocOptions} selected={filters.supportPoc} onChange={(v) => setFilters((f) => ({ ...f, supportPoc: v }))} />
          <label className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-sm ${filters.strategicOnly ? "bg-indigo-50 text-indigo-700" : "text-ink-soft"}`}>
            <input type="checkbox" checked={filters.strategicOnly} onChange={(e) => setFilters((f) => ({ ...f, strategicOnly: e.target.checked }))} />
            ★ Strategic only
          </label>
          <label className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-sm ${filters.minScore ? "bg-indigo-50 text-indigo-700" : "text-ink-soft"}`}>
            Min score
            <input type="range" min={0} max={100} value={filters.minScore} onChange={(e) => setFilters((f) => ({ ...f, minScore: Number(e.target.value) }))} />
            <span className="w-6 tabular-nums">{filters.minScore}</span>
          </label>
          <label className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-sm ${filters.minShipments ? "bg-indigo-50 text-indigo-700" : "text-ink-soft"}`}>
            Min shipments
            <input
              type="number"
              min={0}
              step={1000}
              className="w-24 rounded border border-slate-200 px-1.5 py-0.5 text-sm"
              value={filters.minShipments || ""}
              placeholder="0"
              onChange={(e) => setFilters((f) => ({ ...f, minShipments: Number(e.target.value) || 0 }))}
            />
          </label>
          <label className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-sm ${filters.minSentimentScore ? "bg-indigo-50 text-indigo-700" : "text-ink-soft"}`}>
            Min sentiment
            <input type="range" min={0} max={100} value={filters.minSentimentScore} onChange={(e) => setFilters((f) => ({ ...f, minSentimentScore: Number(e.target.value) }))} />
            <span className="w-6 tabular-nums">{filters.minSentimentScore}</span>
          </label>
          {!filtersEqual(filters, EMPTY_FILTERS) && (
            <button className="pill bg-slate-100 text-ink-soft hover:bg-slate-200" onClick={() => setFilters(EMPTY_FILTERS)}>Clear all</button>
          )}
        </div>

        {/* Bulk actions */}
        {selectedKeys.length > 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-ink px-3 py-2 text-sm text-white">
            <span>{selectedKeys.length} selected</span>
            <select className="input text-ink" value={bulkOwner} onChange={(e) => setBulkOwner(e.target.value)}>
              {OWNERS.filter((o) => o !== "Unassigned").map((o) => <option key={o}>{o}</option>)}
            </select>
            <button className="btn btn-primary border-white/30" onClick={bulkAssign}>Assign owner</button>
            <button className="btn border-white/30 bg-transparent text-white hover:bg-white/10" onClick={() => setSelected({})}>Clear selection</button>
          </div>
        )}

        {/* Table */}
        <div className="card overflow-x-auto p-0">
          <table className="w-full">
            <thead className="border-b border-slate-200 bg-slate-50">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((h) => (
                    <th key={h.id} className="th cursor-pointer select-none" onClick={h.column.getToggleSortingHandler()}>
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      {{ asc: " ▲", desc: " ▼" }[h.column.getIsSorted() as string] ?? ""}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.slice(0, 300).map((row) => (
                <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="td">{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 300 && <div className="px-3 py-2 text-xs text-ink-mute">Showing first 300 of {rows.length.toLocaleString()} — refine filters or export for the full set.</div>}
        </div>
      </div>
    </div>
  );
}
