import { useData } from "../store";
import { monthLabel } from "../lib/format";

// Persistent partial-data banner. Reads meta.partial_months — never hard-codes "June".
export function PartialBanner() {
  const meta = useData((s) => s.meta);
  if (!meta || meta.partial_months.length === 0) return null;
  const labels = meta.partial_months
    .map((m) => meta.partial_labels[m] ?? `${monthLabel(m)} partial`)
    .join(", ");
  return (
    <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-800">
      <span aria-hidden>⚠</span>
      <span>
        <strong>{meta.partial_months.map(monthLabel).join(", ")} is partial</strong> ({labels}). Excluded from
        trend, momentum &amp; whitespace math — shown dashed/greyed in charts.
      </span>
    </div>
  );
}
