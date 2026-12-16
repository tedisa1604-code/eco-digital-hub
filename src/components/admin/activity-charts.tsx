import type { TFn } from "@/i18n/core";

type Row = { month: string; users: number; jobs: number; contracts: number; volume: number; fees: number };
type Key = "users" | "jobs" | "contracts" | "volume";

/**
 * Four small bar charts (one measure each, own scale — never a shared or dual axis), brand green, 12 months.
 * Each bar has a hover/focus tooltip; the same numbers are in the table below for screen readers and copying.
 */
export function ActivityCharts({ rows, t, monthLabel }: { rows: Row[]; t: TFn; monthLabel: (m: string) => string }) {
  const fmt = (k: Key, v: number) => (k === "volume" ? `ETB ${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}` : v.toLocaleString("en-US"));
  const Chart = ({ k }: { k: Key }) => {
    const max = Math.max(1, ...rows.map((r) => r[k]));
    const total = rows.reduce((a, r) => a + r[k], 0);
    const last = rows[rows.length - 1]?.[k] ?? 0;
    return (
      <figure className="card min-w-0 p-5">
        <figcaption>
          <span className="block truncate font-semibold text-navy">{t(`analytics.${k}`)}</span>
          <span className="block text-xs text-slate-500">{t("analytics.thisMonth")}: <strong className="text-navy">{fmt(k, last)}</strong></span>
        </figcaption>
        <p className="mt-3 text-[10px] text-slate-500" aria-hidden>{t("analytics.max")}: {fmt(k, max)}</p>
        <div className="relative mt-1 h-28 border-b border-slate-300" aria-hidden>
          <div className="absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
          <div className="flex h-full items-end gap-[2px]">
            {rows.map((r) => (
              <div key={r.month} className="group relative flex h-full flex-1 items-end">
                <div className={`w-full rounded-t ${r[k] ? "bg-brand group-hover:bg-brand-dark" : ""}`} style={{ height: r[k] ? `${Math.max(3, (r[k] / max) * 100)}%` : 0 }} />
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-navy px-2 py-1 text-[11px] text-white shadow group-hover:block">
                  {monthLabel(r.month)}: {fmt(k, r[k])}</span>
              </div>))}
          </div>
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-slate-500" aria-hidden><span>{monthLabel(rows[0]?.month ?? "")}</span><span>{monthLabel(rows[rows.length - 1]?.month ?? "")}</span></div>
        <p className="mt-2 text-xs text-slate-500">{t("analytics.total12", { total: fmt(k, total) })}</p>
      </figure>);
  };
  return (
    <section aria-labelledby="act-h" className="space-y-3">
      <h2 id="act-h" className="text-lg">{t("analytics.title")}</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{(["users", "jobs", "contracts", "volume"] as const).map((k) => <Chart key={k} k={k} />)}</div>
      <details className="card p-4 text-sm"><summary className="cursor-pointer font-semibold text-brand">{t("analytics.table")}</summary>
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left">
          <thead className="text-xs uppercase text-slate-500"><tr><th scope="col" className="p-2">{t("analytics.month")}</th>
            {(["users", "jobs", "contracts", "volume"] as const).map((k) => <th key={k} scope="col" className="p-2 text-right">{t(`analytics.${k}`)}</th>)}
            <th scope="col" className="p-2 text-right">{t("analytics.fees")}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{rows.map((r) => <tr key={r.month}><th scope="row" className="p-2 font-medium">{monthLabel(r.month)}</th>
            {(["users", "jobs", "contracts", "volume"] as const).map((k) => <td key={k} className="p-2 text-right">{fmt(k, r[k])}</td>)}
            <td className="p-2 text-right">ETB {r.fees.toLocaleString("en-US", { maximumFractionDigits: 0 })}</td></tr>)}</tbody></table></div>
      </details>
    </section>);
}
