// Formatting helpers. NO currency anywhere — value is expressed as volume + bands.

export function compactNum(n: number): string {
  if (n == null) return "0";
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return (n / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1) + "M";
  if (abs >= 1_000) return (n / 1_000).toFixed(abs >= 10_000 ? 0 : 1) + "K";
  return String(n);
}

export function fullNum(n: number): string {
  return (n ?? 0).toLocaleString("en-IN");
}

// Month code "03-26" -> "Mar". For axes/labels.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function monthLabel(code: string): string {
  const mm = parseInt(code.slice(0, 2), 10);
  return MONTHS[mm - 1] ?? code;
}

// Turn a play's signal object into a terse "key signal" string, e.g. "NDR 27K · Nova 0".
export function keySignal(signal: Record<string, unknown>): string {
  const parts: string[] = [];
  const map: Record<string, string> = {
    ndr_suite_volume: "NDR",
    ndr_ai_agent: "Nova",
    recommendation_volume: "Rec",
    recommendation_smartalloc: "SmartAlloc",
    tracking_volume: "Tracking",
    control_tower: "CT",
    coverage_pct: "covered",
    edd_volume: "EDD",
    sms_volume: "SMS",
    pod_volume: "POD",
    booking_reverse: "Reverse",
    dashboard_reports: "Reports",
    order_creation: "Orders",
    ndr: "NDR",
    returns: "Returns",
  };
  for (const [k, v] of Object.entries(signal)) {
    const label = map[k];
    if (!label) continue;
    if (typeof v === "number") {
      parts.push(`${label} ${k === "coverage_pct" ? v + "%" : compactNum(v)}`);
    }
  }
  return parts.slice(0, 3).join(" · ");
}

export const TIER_ORDER = ["Enterprise", "Mid", "SMB", "Long-tail"];
export const BAND_ORDER = ["Very-High", "High", "Med", "Low"];
export const READINESS_ORDER = ["Ready-now", "Nurture", "Protect-first"];
