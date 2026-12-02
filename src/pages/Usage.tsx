import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useData } from "../store";
import { Card, MomentumChip, PageHeader, SectionTitle, Stat } from "../components/ui";
import { Sparkline } from "../components/charts";
import { compactNum, fullNum, monthLabel } from "../lib/format";
import { PRODUCT_COLOR } from "../lib/theme";
import { featureAdoption } from "../lib/selectors";
import type { Account, FeatureFacts } from "../types";

// "What is this company actually using, and how much?" — pure usage detail (not whitespace).
export function Usage() {
  const { name } = useParams();
  const accounts = useData((s) => s.accounts);
  const byName = useData((s) => s.byName);
  const meta = useData((s) => s.meta);
  const nav = useNavigate();
  const selected = name ? decodeURIComponent(name) : "";
  const [q, setQ] = useState(selected);
  const a = selected ? byName[selected] : undefined;

  function submit(e: FormEvent) {
    e.preventDefault();
    const t = q.trim().toLowerCase();
    if (!t) return;
    const match = accounts.find((x) => x.account.toLowerCase() === t) ?? accounts.find((x) => x.account.toLowerCase().includes(t));
    if (match) nav(`/usage/${encodeURIComponent(match.account)}`);
  }

  const picker = (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        className="input w-64"
        list="usage-accounts"
        placeholder="Enter a company name…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <datalist id="usage-accounts">
        {accounts.map((x) => (
          <option key={x.account} value={x.account} />
        ))}
      </datalist>
      <button className="btn btn-primary" type="submit">
        View usage
      </button>
    </form>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Usage Explorer" subtitle="What a company actually uses today, and how much — the adoption detail, not whitespace." actions={picker} />
      {!a ? (
        <>
          <ProductMonthExplorer accounts={accounts} months={[...(meta?.complete_months ?? []), ...(meta?.partial_months ?? [])]} partialMonths={meta?.partial_months ?? []} />
          <ProductUsageExplorer accounts={accounts} completeMonths={meta?.complete_months ?? []} />
          <UsagePrompt accounts={accounts} />
        </>
      ) : (
        <UsageDetail account={a} />
      )}
    </div>
  );
}

// Multi-select products with include/exclude → every company using ALL the "include" products and NONE of
// the "exclude" ones, with each product's monthly average + recent June usage. Searchable, paginated, exportable.
// "Using" counts usage through June (recency) — features[k].used_recent — not just complete-month adoption.
const PAGE_SIZE = 25;
type Mode = "include" | "exclude";
const isUsing = (a: Account, k: string) => a.features[k]?.used_recent ?? a.features[k]?.adopted ?? false;

// Pick ONE product + a minimum usage volume + specific months → every company whose usage of that
// product summed across the chosen months clears the bar, with the per-month breakdown. Exportable.
function ProductMonthExplorer({ accounts, months, partialMonths }: { accounts: Account[]; months: string[]; partialMonths: string[] }) {
  const options = useMemo(() => {
    const adopt = featureAdoption(accounts);
    return [...adopt].sort((x, y) => Number(Boolean(y.star)) - Number(Boolean(x.star)) || y.adopted - x.adopted);
  }, [accounts]);
  const nameByKey = useMemo(() => Object.fromEntries(options.map((o) => [o.key, o.name])), [options]);
  const [product, setProduct] = useState<string>(() => (options.some((o) => o.key === "Tracking") ? "Tracking" : options[0]?.key ?? ""));
  const [minUsage, setMinUsage] = useState(1000);
  const [selMonths, setSelMonths] = useState<Set<string>>(() => new Set(months.filter((m) => !partialMonths.includes(m))));
  const [companyQ, setCompanyQ] = useState("");
  const [page, setPage] = useState(0);
  const isPartial = (m: string) => partialMonths.includes(m);
  const monthList = useMemo(() => [...selMonths].sort(), [selMonths]);

  const rows = useMemo(() => {
    if (!product || !selMonths.size) return [];
    return accounts
      .map((a) => {
        const series = a.series[product] ?? [];
        const cells: Record<string, number> = {};
        let total = 0;
        for (const p of series) if (selMonths.has(p.m)) { cells[p.m] = p.v; total += p.v; }
        return { account: a.account, tier: a.scale_tier, cells, total };
      })
      .filter((r) => r.total >= minUsage)
      .sort((x, y) => y.total - x.total);
  }, [accounts, product, selMonths, minUsage]);

  const filtered = useMemo(() => {
    const q = companyQ.trim().toLowerCase();
    return q ? rows.filter((r) => r.account.toLowerCase().includes(q)) : rows;
  }, [rows, companyQ]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  function toggleMonth(m: string) {
    setPage(0);
    setSelMonths((s) => {
      const n = new Set(s);
      if (n.has(m)) n.delete(m);
      else n.add(m);
      return n;
    });
  }
  function exportCsv() {
    const head = ["Company", "Tier", ...monthList.map((m) => monthLabel(m)), `${nameByKey[product] ?? product} total`];
    const lines = filtered.map((r) =>
      [r.account, r.tier, ...monthList.map((m) => Math.round(r.cells[m] ?? 0)), Math.round(r.total)].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","),
    );
    const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${product}-usage-${monthList.join("_")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card>
      <SectionTitle hint="pick a product, a minimum usage, and the months — get every company over that bar (exportable)">
        Companies by product usage & volume
      </SectionTitle>
      <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm">
          <div className="mb-0.5 text-xs text-ink-mute">Product</div>
          <select className="input w-56" value={product} onChange={(e) => { setProduct(e.target.value); setPage(0); }}>
            {options.map((o) => (
              <option key={o.key} value={o.key}>{o.star ? "★ " : ""}{o.name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <div className="mb-0.5 text-xs text-ink-mute">Min usage (sum of selected months)</div>
          <input type="number" className="input w-40" min={0} step={100} value={minUsage} onChange={(e) => { setMinUsage(Number(e.target.value) || 0); setPage(0); }} />
        </label>
        <div className="text-sm">
          <div className="mb-0.5 text-xs text-ink-mute">Months</div>
          <div className="flex flex-wrap gap-1.5">
            {months.map((m) => (
              <button key={m} onClick={() => toggleMonth(m)} className={`pill ${selMonths.has(m) ? "bg-ink text-white" : "bg-slate-100 text-ink-soft hover:bg-slate-200"}`}>
                {monthLabel(m)}{isPartial(m) ? "*" : ""}
              </button>
            ))}
          </div>
        </div>
      </div>
      {partialMonths.length > 0 && <p className="mt-1 text-[11px] text-ink-mute">* {monthLabel(partialMonths[0])} is partial (through mid-month).</p>}

      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink-soft">
            <span className="font-semibold">{filtered.length}</span> compan{filtered.length === 1 ? "y" : "ies"} using{" "}
            <span className="font-medium">{nameByKey[product] ?? product}</span> ≥ {fullNum(minUsage)} across {monthList.map((m) => monthLabel(m)).join(", ") || "—"}
          </p>
          <div className="flex items-center gap-2">
            <input className="input w-48" placeholder="Filter companies…" value={companyQ} onChange={(e) => { setCompanyQ(e.target.value); setPage(0); }} />
            <button className="btn btn-sm" onClick={exportCsv} disabled={!filtered.length}>Export CSV</button>
          </div>
        </div>
        {!selMonths.size ? (
          <p className="text-sm text-ink-mute">Select at least one month.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-y border-slate-200 bg-slate-50 text-left">
                <tr>
                  <th className="th">Company</th>
                  <th className="th">Tier</th>
                  {monthList.map((m) => <th key={m} className="th text-right">{monthLabel(m)}</th>)}
                  <th className="th text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => (
                  <tr key={r.account} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="td font-medium"><Link to={`/usage/${encodeURIComponent(r.account)}`} className="hover:underline">{r.account}</Link></td>
                    <td className="td text-ink-soft">{r.tier}</td>
                    {monthList.map((m) => <td key={m} className="td tabular-nums text-right">{compactNum(Math.round(r.cells[m] ?? 0))}</td>)}
                    <td className="td tabular-nums text-right font-semibold">{compactNum(Math.round(r.total))}</td>
                  </tr>
                ))}
                {!pageRows.length && <tr><td className="td text-ink-mute" colSpan={monthList.length + 3}>No companies meet this threshold.</td></tr>}
              </tbody>
            </table>
            {pageCount > 1 && (
              <div className="mt-2 flex items-center justify-center gap-3 text-sm">
                <button className="btn btn-sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Prev</button>
                <span className="text-ink-mute">Page {safePage + 1} / {pageCount}</span>
                <button className="btn btn-sm" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next</button>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function ProductUsageExplorer({ accounts, completeMonths }: { accounts: Account[]; completeMonths: string[] }) {
  const [picks, setPicks] = useState<Record<string, Mode>>({});
  const [includeMode, setIncludeMode] = useState<"AND" | "OR">("AND");
  const [featFilter, setFeatFilter] = useState("");
  const [companyQ, setCompanyQ] = useState("");
  const [page, setPage] = useState(0);

  const options = useMemo(() => {
    const adopt = featureAdoption(accounts);
    return [...adopt].sort((x, y) => Number(Boolean(y.star)) - Number(Boolean(x.star)) || y.adopted - x.adopted);
  }, [accounts]);
  const nameByKey = useMemo(() => Object.fromEntries(options.map((o) => [o.key, o.name])), [options]);
  const visibleOptions = useMemo(() => {
    const f = featFilter.trim().toLowerCase();
    return f ? options.filter((o) => o.name.toLowerCase().includes(f) || o.key.toLowerCase().includes(f)) : options;
  }, [options, featFilter]);

  const includeKeys = useMemo(() => Object.keys(picks).filter((k) => picks[k] === "include"), [picks]);
  const excludeKeys = useMemo(() => Object.keys(picks).filter((k) => picks[k] === "exclude"), [picks]);

  // Click cycles a chip: off → include → exclude → off.
  const cycle = (key: string) => {
    setPage(0);
    setPicks((p) => {
      const next = { ...p };
      if (!next[key]) next[key] = "include";
      else if (next[key] === "include") next[key] = "exclude";
      else delete next[key];
      return next;
    });
  };

  // Companies using the include products (ALL in AND mode, ANY in OR mode) and NONE of the
  // exclude products (usage = through June).
  const rows = useMemo(() => {
    if (!includeKeys.length) return [];
    return accounts
      .filter(
        (a) =>
          (includeMode === "OR" ? includeKeys.some((k) => isUsing(a, k)) : includeKeys.every((k) => isUsing(a, k))) &&
          excludeKeys.every((k) => !isUsing(a, k)),
      )
      .map((a) => {
        const cells: Record<string, { avg: number; june: number }> = {};
        let total = 0;
        for (const k of includeKeys) {
          // In OR mode a company may use only some includes; show 0 for the ones it doesn't use.
          const avg = isUsing(a, k) ? a.features[k]?.volume_avg ?? 0 : 0;
          cells[k] = { avg, june: isUsing(a, k) ? a.features[k]?.volume_june ?? 0 : 0 };
          total += avg;
        }
        return { account: a.account, tier: a.scale_tier, cells, total };
      })
      .sort((x, y) => y.total - x.total);
  }, [accounts, includeKeys, excludeKeys, includeMode]);

  const filteredRows = useMemo(() => {
    const q = companyQ.trim().toLowerCase();
    return q ? rows.filter((r) => r.account.toLowerCase().includes(q)) : rows;
  }, [rows, companyQ]);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filteredRows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const period = completeMonths.length ? `${monthLabel(completeMonths[0])}–${monthLabel(completeMonths[completeMonths.length - 1])}` : "complete months";

  function exportCsv() {
    const head = ["Company", "Tier", ...includeKeys.flatMap((k) => [`${nameByKey[k] ?? k} avg/mo`, `${nameByKey[k] ?? k} June`]), "Total avg/mo"];
    const lines = filteredRows.map((r) =>
      [r.account, r.tier, ...includeKeys.flatMap((k) => [Math.round(r.cells[k].avg), Math.round(r.cells[k].june)]), Math.round(r.total)]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","),
    );
    const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "product-usage.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card>
      <SectionTitle hint="click a product to include it, click again to EXCLUDE — find who uses some products but not others">
        Companies by product usage
      </SectionTitle>

      <input className="input mb-2 w-full max-w-sm" placeholder="Filter products… (e.g. SmartAlloc, EDD, Edit Order)" value={featFilter} onChange={(e) => setFeatFilter(e.target.value)} />
      <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
        {visibleOptions.map((o) => {
          const mode = picks[o.key];
          const cls = mode === "include" ? "bg-ink text-white" : mode === "exclude" ? "bg-rose-600 text-white" : "bg-slate-100 text-ink-soft hover:bg-slate-200";
          return (
            <button key={o.key} onClick={() => cycle(o.key)} className={`pill ${cls}`} title={`${o.adopted} adopted · click to include → exclude → off`}>
              {mode === "exclude" && <span>not&nbsp;</span>}
              {o.star && <span className={mode ? "" : "text-amber-500"}>★ </span>}
              {o.name}
            </button>
          );
        })}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-mute">
        <span>
          <span className="inline-block rounded bg-ink px-1.5 text-white">include</span> = using ·
          <span className="ml-1 inline-block rounded bg-rose-600 px-1.5 text-white">not</span> = not using. "Using" counts activity through June.
        </span>
        {includeKeys.length > 1 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="text-ink-soft">Match includes:</span>
            <span className="inline-flex overflow-hidden rounded border border-slate-300">
              {(["AND", "OR"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => { setIncludeMode(m); setPage(0); }}
                  className={`px-2 py-0.5 font-medium ${includeMode === m ? "bg-ink text-white" : "bg-white text-ink-soft hover:bg-slate-100"}`}
                  title={m === "AND" ? "uses every selected product" : "uses any one of the selected products"}
                >
                  {m}
                </button>
              ))}
            </span>
            <span>{includeMode === "AND" ? "uses all" : "uses any"}</span>
          </span>
        )}
      </div>

      {!includeKeys.length ? (
        <p className="mt-3 text-sm text-ink-mute">Pick at least one product to include (e.g. SmartAlloc) to list the companies using it — then add more includes/excludes to narrow (e.g. using Order Confirmation but <em>not</em> Edit Orders).</p>
      ) : (
        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-soft">
              <span className="font-semibold">{filteredRows.length}</span> compan{filteredRows.length === 1 ? "y" : "ies"} using{" "}
              {includeMode === "OR" && includeKeys.length > 1 && <span className="text-ink-mute">any of </span>}
              <span className="font-medium">{includeKeys.map((k) => nameByKey[k] ?? k).join(includeMode === "OR" ? " / " : " + ")}</span>
              {excludeKeys.length > 0 && <span className="text-rose-600"> · not using {excludeKeys.map((k) => nameByKey[k] ?? k).join(", ")}</span>}
              <span className="text-ink-mute"> · avg over {period} + June (partial)</span>
            </p>
            <div className="flex items-center gap-2">
              <input className="input w-44" placeholder="Search company…" value={companyQ} onChange={(e) => { setCompanyQ(e.target.value); setPage(0); }} />
              <button className="btn btn-sm" onClick={exportCsv} title="Download the current list as CSV">Export CSV</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-y border-slate-200 bg-slate-50">
                <tr>
                  <th className="th">Company</th>
                  <th className="th">Tier</th>
                  {includeKeys.map((k) => (
                    <th key={k} className="th text-right">{nameByKey[k] ?? k}<span className="font-normal text-ink-mute"> · avg / Jun</span></th>
                  ))}
                  {includeKeys.length > 1 && <th className="th text-right">Total /mo</th>}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => (
                  <tr key={r.account} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="td font-medium">
                      <Link to={`/usage/${encodeURIComponent(r.account)}`} className="text-indigo-600 hover:underline">{r.account}</Link>
                    </td>
                    <td className="td text-xs text-ink-mute">{r.tier}</td>
                    {includeKeys.map((k) => (
                      <td key={k} className="td tabular-nums text-right">
                        {compactNum(Math.round(r.cells[k].avg))}
                        <span className="text-xs text-ink-mute"> · {r.cells[k].june > 0 ? compactNum(Math.round(r.cells[k].june)) : "—"}</span>
                      </td>
                    ))}
                    {includeKeys.length > 1 && <td className="td tabular-nums text-right font-semibold">{compactNum(Math.round(r.total))}</td>}
                  </tr>
                ))}
                {pageRows.length === 0 && (
                  <tr><td className="td text-ink-mute" colSpan={includeKeys.length + 3}>No companies match these include/exclude filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {filteredRows.length > PAGE_SIZE && (
            <div className="mt-2 flex items-center justify-between text-xs text-ink-mute">
              <span>Showing {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, filteredRows.length)} of {filteredRows.length}</span>
              <div className="flex items-center gap-2">
                <button className="btn btn-sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>← Prev</button>
                <span className="tabular-nums">Page {safePage + 1}/{pageCount}</span>
                <button className="btn btn-sm" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next →</button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function UsagePrompt({ accounts }: { accounts: Account[] }) {
  const broad = useMemo(() => [...accounts].sort((x, y) => y.breadth - x.breadth).slice(0, 12), [accounts]);
  return (
    <Card>
      <SectionTitle hint="or type any company above">Pick a company</SectionTitle>
      <p className="mb-3 text-sm text-ink-mute">Broadest adopters to start with:</p>
      <div className="flex flex-wrap gap-2">
        {broad.map((a) => (
          <Link key={a.account} to={`/usage/${encodeURIComponent(a.account)}`} className="pill bg-slate-100 text-ink-soft hover:bg-slate-200">
            {a.account} <span className="text-ink-mute">· {a.breadth} features</span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

function UsageDetail({ account }: { account: Account }) {
  // Features with real usage (volume > 0), grouped, sorted by volume.
  const inUse = useMemo(
    () => Object.entries(account.features).filter(([, f]) => f.volume_sum > 0).sort(([, x], [, y]) => y.volume_sum - x.volume_sum),
    [account],
  );
  const totalVol = inUse.reduce((s, [, f]) => s + f.volume_sum, 0);
  const groups = useMemo(() => {
    const g: Record<string, [string, FeatureFacts][]> = {};
    for (const [k, f] of inUse) (g[f.group] ??= []).push([k, f]);
    return g;
  }, [inUse]);
  const topBars = inUse.slice(0, 12);
  const maxVol = topBars[0]?.[1].volume_sum || 1;
  const suitesInUse = Object.entries(account.suites).filter(([, s]) => s.volume_sum > 0);

  if (inUse.length === 0) {
    return (
      <Card className="text-sm text-ink-mute">
        {account.account} has no recorded product usage in the complete months.{" "}
        <Link className="underline" to={`/account/${encodeURIComponent(account.account)}`}>
          Open Account 360
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Features in use" value={inUse.length} sub={`of ${Object.keys(account.features).length} mapped`} />
        <Stat label="Total monthly volume" value={compactNum(totalVol)} sub="across complete months" />
        <Stat label="Scale tier" value={account.scale_tier} sub={`scale ${compactNum(account.scale_value)}`} />
        <Stat
          label="Account"
          value={<Link to={`/account/${encodeURIComponent(account.account)}`} className="text-indigo-600 hover:underline">360 view →</Link>}
          sub={`rank #${account.scoring.rank_portfolio}`}
        />
      </div>

      {/* Top usage by volume */}
      <Card>
        <SectionTitle hint="highest-volume features · complete months">Top usage by volume</SectionTitle>
        <div className="space-y-2">
          {topBars.map(([k, f]) => {
            const color = f.star ? PRODUCT_COLOR[f.star] : "#6366f1";
            return (
              <div key={k} className="flex items-center gap-3">
                <div className="w-44 shrink-0 truncate text-sm text-ink-soft" title={f.name}>
                  {f.star && <span className="mr-1" style={{ color }}>★</span>}
                  {f.name}
                </div>
                <div className="h-3 flex-1 rounded-full bg-slate-100">
                  <div className="h-3 rounded-full" style={{ width: `${(f.volume_sum / maxVol) * 100}%`, background: color }} />
                </div>
                <div className="w-16 shrink-0 text-right text-xs font-semibold tabular-nums">{compactNum(f.volume_sum)}</div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Suites */}
      {suitesInUse.length > 0 && (
        <Card>
          <SectionTitle hint="bundled product families">Suites in use</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {suitesInUse.map(([k, s]) => (
              <div key={k} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{s.name}</span>
                  <MomentumChip m={s.momentum} label={false} />
                </div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{compactNum(s.volume_sum)}</div>
                <div className="text-xs text-ink-mute">total · {s.consistency}/5 mo active</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Per-group feature detail */}
      <div className="grid gap-4 lg:grid-cols-2">
        {Object.entries(groups).map(([group, feats]) => (
          <Card key={group}>
            <SectionTitle hint={`${feats.length} in use`}>{group.replace(/_/g, " ")}</SectionTitle>
            <div className="space-y-2.5">
              {feats.map(([k, f]) => (
                <div key={k} className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm">
                      {f.star && <span style={{ color: PRODUCT_COLOR[f.star] }}>★</span>}
                      <span className="truncate font-medium">{f.name}</span>
                      <MomentumChip m={f.momentum} label={false} />
                    </div>
                    <div className="text-xs text-ink-mute">
                      <span className="font-semibold text-ink-soft tabular-nums">{fullNum(f.volume_sum)}</span> total · {compactNum(f.volume_avg)}/mo · {f.consistency}/5 mo
                    </div>
                  </div>
                  <Sparkline points={account.series[k] ?? []} color={f.star ? PRODUCT_COLOR[f.star] : "#94a3b8"} width={90} height={28} />
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
