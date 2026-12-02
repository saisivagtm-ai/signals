import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useData } from "../store";
import { Card, CopyButton, PageHeader, SectionTitle, TableSection } from "../components/ui";

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

const VIA_PILL: Record<string, string> = {
  company: "bg-slate-100 text-slate-500",
  contact: "bg-cyan-100 text-cyan-700",
  name: "bg-amber-100 text-amber-700",
};

// Full-page, readable company context (CRM + research) — the "expand" target from Account 360.
export function CompanyIntel() {
  const { name } = useParams();
  const account = name ? decodeURIComponent(name) : "";
  const companyIntel = useData((s) => s.companyIntel);
  const loadIntel = useData((s) => s.loadIntel);
  const calls = useData((s) => s.callsByAccount)[account] ?? [];
  const intel = account ? companyIntel[account] : undefined;
  const [state, setState] = useState<{ busy: boolean; msg?: string }>({ busy: false });

  // Auto-load if not cached (e.g. opened directly / not in the prewarmed top-N).
  useEffect(() => {
    let cancelled = false;
    if (account && !intel && !state.busy) {
      setState({ busy: true });
      loadIntel(account).then((r) => {
        if (!cancelled) setState({ busy: false, msg: r.ok ? undefined : r.error });
      });
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);

  async function refresh() {
    setState({ busy: true });
    const r = await loadIntel(account);
    setState({ busy: false, msg: r.ok ? undefined : r.error });
  }

  const crm = intel?.crm;
  const research = intel?.research;
  const deals = crm?.deals ?? [];
  const contacts = crm?.contacts ?? [];
  const acts = crm?.activities ?? [];
  const byVia = crm?.dealsByVia;

  // Plain-text export of the whole company context (for the Copy button).
  function buildText(): string {
    const L: string[] = [`# ${account} — Company Intelligence`];
    if (crm?.company) L.push(`Company: ${crm.company.name}${crm.company.industry ? ` · ${crm.company.industry}` : ""}${crm.company.domain ? ` · ${crm.company.domain}` : ""}${crm.owner?.name ? ` · owner ${crm.owner.name}` : ""} (${crm.confidence} match)`);
    if (research?.relationship_summary) L.push(`\nRelationship: ${research.relationship_summary}`);
    if (intel?.blended_next_action) L.push(`Next action: ${intel.blended_next_action}`);
    if (deals.length) {
      L.push(`\n## Deals (${deals.length})`);
      for (const d of deals) L.push(`- ${d.name} · ${d.stage}${d.amount != null ? ` · ${d.currency ?? ""} ${d.amount}` : ""}${d.closeDate ? ` · ${new Date(d.closeDate).toLocaleDateString()}` : ""}${d.via ? ` [${d.via}]` : ""}`);
    }
    if (contacts.length) {
      L.push(`\n## Contacts (${contacts.length})`);
      for (const c of contacts) L.push(`- ${c.name}${c.title ? ` · ${c.title}` : ""}${c.email ? ` · ${c.email}` : ""}`);
    }
    if (acts.length) {
      L.push(`\n## Activity (${acts.length})`);
      for (const a of acts) L.push(`- [${a.type}] ${a.title}${a.timestamp ? ` · ${new Date(a.timestamp).toLocaleDateString()}` : ""}${a.snippet ? ` — ${a.snippet}` : ""}`);
    }
    if (research?.found) {
      L.push(`\n## Research`);
      if (research.what_they_do) L.push(`${research.industry ? research.industry + " — " : ""}${research.what_they_do}`);
      if (research.recent_news.length) L.push(`News:\n${research.recent_news.map((n) => `- ${n.claim} (${n.source_url})`).join("\n")}`);
      if (research.pain_signals.length) L.push(`Pain signals:\n${research.pain_signals.map((n) => `- ${n.claim} (${n.source_url})`).join("\n")}`);
    }
    if (calls.length) {
      L.push(`\n## Calls (${calls.length})`);
      for (const c of calls) L.push(`- [${c.call_type}] ${c.title}${c.date ? ` · ${new Date(c.date).toLocaleDateString()}` : ""} · ${c.sentiment}${c.summary ? `\n  ${c.summary}` : ""}${c.objections.length ? `\n  Objections: ${c.objections.join("; ")}` : ""}`);
    }
    return L.join("\n");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            <Link to={`/account/${encodeURIComponent(account)}`} className="text-sm font-normal text-ink-mute hover:underline">← {account}</Link>
            <span>Company Intelligence</span>
          </span>
        }
        subtitle="Full HubSpot CRM context + web research — every record linked to source."
        actions={
          <div className="flex items-center gap-2">
            {intel && <CopyButton getText={buildText} label="Copy all" />}
            <Link to={`/usage/${encodeURIComponent(account)}`} className="btn btn-sm">Usage ↗</Link>
            <button className="btn btn-sm" onClick={refresh} disabled={state.busy}>
              {state.busy ? "Loading…" : "↻ Refresh"}
            </button>
          </div>
        }
      />

      {state.msg && <Card className="text-sm note-bad">Could not load: {state.msg}</Card>}

      {!intel ? (
        <Card className="p-10 text-center text-sm text-ink-mute">{state.busy ? "Pulling CRM + research…" : "No intelligence yet — hit Refresh."}</Card>
      ) : (
        <>
          {/* Company summary */}
          <Card>
            {crm?.connected && (crm.matched || crm.company) ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {crm.company?.hubspotUrl ? (
                  <a href={crm.company.hubspotUrl} target="_blank" rel="noreferrer" className="text-lg font-semibold text-ink hover:underline">
                    {crm.company?.name} ↗
                  </a>
                ) : (
                  <span className="text-lg font-semibold">{crm.company?.name ?? account}</span>
                )}
                <span className="pill bg-slate-100 text-slate-500" title={crm.reason ?? ""}>{crm.confidence} match</span>
                {crm.company?.industry && <span className="text-sm text-ink-mute">{crm.company.industry}</span>}
                {crm.company?.lifecycleStage && <span className="text-sm text-ink-mute">· {crm.company.lifecycleStage}</span>}
                {crm.company?.domain && <span className="text-sm text-ink-mute">· {crm.company.domain}</span>}
                {crm.company?.employees && <span className="text-sm text-ink-mute">· {crm.company.employees} employees</span>}
                {crm.owner?.name && <span className="text-sm text-ink-mute">· owner {crm.owner.name}</span>}
              </div>
            ) : (
              <p className="text-sm text-ink-mute">
                {deals.length ? `No company record matched in HubSpot — ${deals.length} deal(s) found by name/contacts.` : "No HubSpot company matched."}
              </p>
            )}
            {byVia && deals.length > 0 && (
              <p className="mt-1 text-xs text-ink-mute">
                {deals.length} deals · {byVia.company} via company · {byVia.contact} via contacts · {byVia.name} by name
              </p>
            )}
            {research?.relationship_summary && <p className="mt-2 panel-soft text-sm text-ink-soft">{research.relationship_summary}</p>}
            {intel.blended_next_action && (
              <div className="mt-2 rounded-lg border border-indigo-100 bg-indigo-50/50 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Recommended next action</div>
                <p className="mt-0.5 text-sm text-ink-soft">{intel.blended_next_action}</p>
              </div>
            )}
          </Card>

          {/* Deals + Contacts */}
          <div className="grid gap-4 lg:grid-cols-2">
            <TableSection title={`Deals (${deals.length})`} hint="HubSpot · linked">
              {deals.length === 0 ? (
                <p className="p-4 text-sm text-ink-mute">No deals found.</p>
              ) : (
                <table className="w-full">
                  <thead className="border-y border-slate-200 bg-slate-50">
                    <tr>
                      <th className="th">Deal</th>
                      <th className="th">Stage</th>
                      <th className="th">Amount</th>
                      <th className="th">Close</th>
                      <th className="th">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deals.map((d, i) => (
                      <tr key={d.id ?? i} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="td font-medium">
                          {d.hubspotUrl ? (
                            <a href={d.hubspotUrl} target="_blank" rel="noreferrer" className="text-ink hover:underline">{d.name} ↗</a>
                          ) : (
                            d.name
                          )}
                        </td>
                        <td className="td text-ink-soft">{d.stage}</td>
                        <td className="td tabular-nums">{d.amount != null ? `${d.currency ? d.currency + " " : ""}${d.amount.toLocaleString("en-IN")}` : "—"}</td>
                        <td className="td text-xs text-ink-mute">{d.closeDate ? new Date(d.closeDate).toLocaleDateString() : "—"}</td>
                        <td className="td">{d.via && <span className={`pill ${VIA_PILL[d.via] ?? "bg-slate-100 text-slate-500"}`}>{d.via}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </TableSection>

            <Card>
              <SectionTitle hint="HubSpot · linked">Contacts ({contacts.length})</SectionTitle>
              {contacts.length === 0 ? (
                <p className="text-sm text-ink-mute">No contacts associated.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {contacts.map((c) => (
                    <div key={c.id} className="rounded-lg border border-slate-200 p-2.5">
                      <a href={c.hubspotUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-ink hover:underline">{c.name} ↗</a>
                      {c.title && <div className="text-xs text-ink-mute">{c.title}</div>}
                      {c.email && <div className="truncate text-xs text-ink-mute">{c.email}</div>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Activity + Research */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <SectionTitle hint="notes · calls · emails · meetings">Activity timeline ({acts.length})</SectionTitle>
              {acts.length === 0 ? (
                <p className="text-sm text-ink-mute">No recent activity.</p>
              ) : (
                <ul className="space-y-2">
                  {acts.map((act, i) => (
                    <li key={i} className="border-l-2 border-slate-200 pl-3 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-1 text-[10px] uppercase text-ink-mute">{act.type}</span>
                        {act.hubspotUrl ? (
                          <a href={act.hubspotUrl} target="_blank" rel="noreferrer" className="font-medium text-ink-soft hover:underline">{act.title}</a>
                        ) : (
                          <span className="font-medium text-ink-soft">{act.title}</span>
                        )}
                        {act.timestamp && <span className="text-ink-mute">· {new Date(act.timestamp).toLocaleDateString()}</span>}
                        {act.source === "deal" && act.sourceName && (
                          <span className="rounded bg-amber-50 px-1 text-[10px] text-amber-700" title="Activity logged on this deal">Deal · {act.sourceName}</span>
                        )}
                        {act.source === "contact" && act.sourceName && (
                          <span className="rounded bg-slate-50 px-1 text-[10px] text-ink-mute" title="Activity logged on this contact">{act.sourceName}</span>
                        )}
                      </div>
                      {act.snippet && <p className="mt-0.5 text-ink-mute">{act.snippet}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <SectionTitle hint="web · source-cited">Research</SectionTitle>
              {!research?.found ? (
                <p className="text-sm text-ink-mute">No research found.</p>
              ) : (
                <div className="space-y-3 text-sm">
                  {research.what_they_do && (
                    <p className="text-ink-soft">
                      {research.industry && <span className="font-medium">{research.industry} — </span>}
                      {research.what_they_do}
                    </p>
                  )}
                  {research.recent_news.length > 0 && (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Recent news</div>
                      <ul className="list-disc pl-4 text-xs text-ink-soft">
                        {research.recent_news.map((n, i) => (
                          <li key={i}>
                            {n.claim} <a href={n.source_url} target="_blank" rel="noreferrer" className="text-violet-600 hover:underline">[{host(n.source_url)}]</a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {research.pain_signals.length > 0 && (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Likely pain signals</div>
                      <ul className="list-disc pl-4 text-xs text-ink-soft">
                        {research.pain_signals.map((n, i) => (
                          <li key={i}>
                            {n.claim} <a href={n.source_url} target="_blank" rel="noreferrer" className="text-violet-600 hover:underline">[{host(n.source_url)}]</a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {research.sources.length > 0 && (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">All sources</div>
                      <ul className="list-disc pl-4 text-xs text-ink-soft">
                        {research.sources.map((s, i) => (
                          <li key={i}>
                            <a href={s.url} target="_blank" rel="noreferrer" className="text-violet-600 hover:underline">{s.title || host(s.url)}</a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>

          {/* Call transcripts for this company */}
          <Card>
            <SectionTitle hint="recorded AE + CSM calls · primary source of truth">
              Calls ({calls.length})
            </SectionTitle>
            {calls.length === 0 ? (
              <p className="text-sm text-ink-mute">
                No transcripts indexed for {account}.{" "}
                <Link to="/call-intel" className="text-indigo-600 hover:underline">Ask Call Intelligence ↗</Link>
              </p>
            ) : (
              <div className="space-y-2">
                {calls.map((c) => (
                  <div key={c.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="pill bg-slate-100 text-ink-soft">{c.call_type}</span>
                      <span className="text-sm font-medium text-ink">{c.title}</span>
                      {c.date && <span className="text-xs text-ink-mute">{new Date(c.date).toLocaleDateString()}</span>}
                      <span className={`pill ${c.sentiment === "positive" ? "bg-emerald-100 text-emerald-700" : c.sentiment === "negative" ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-500"}`}>{c.sentiment}</span>
                    </div>
                    {c.summary && <p className="mt-1 text-xs text-ink-soft">{c.summary}</p>}
                    {c.objections.length > 0 && (
                      <p className="mt-1 text-xs text-ink-mute"><span className="font-medium">Objections:</span> {c.objections.join(" · ")}</p>
                    )}
                    {c.competitors.length > 0 && (
                      <p className="text-xs text-ink-mute"><span className="font-medium">Competitors:</span> {c.competitors.join(", ")}</p>
                    )}
                    {c.team_reps.length > 0 && <p className="text-[11px] text-ink-mute">ShipSense: {c.team_reps.join(", ")}</p>}
                  </div>
                ))}
              </div>
            )}
            <p className="mt-2 text-[11px] text-ink-mute">Old calls from Drive exports; newer Fireflies calls plug into the same index. Ask the <Link to="/call-intel" className="text-indigo-600 hover:underline">Call Intelligence</Link> page for cross-call analysis.</p>
          </Card>
        </>
      )}
    </div>
  );
}
