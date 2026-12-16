import type { viewSeries } from "@/lib/views";

type Data = Awaited<ReturnType<typeof viewSeries>>;
type T = (k: string, v?: Record<string, string | number>) => string;

/** Small "views in the last 30 days" card with a bar chart. Visible only to the owner. */
export function ViewStats({ label, data, t, hint }: { label: string; data: Data; t: T; hint?: string }) {
  const max = Math.max(1, ...data.series.map((d) => d.views));
  const change = data.prev7 ? Math.round(((data.last7 - data.prev7) / data.prev7) * 100) : null;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 text-start" aria-label={label}>
      <h2 className="text-base">{label}</h2>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p><span className="text-2xl font-semibold text-navy">{data.last7}</span> <span className="text-sm text-slate-500">{t("views.last7")}</span></p>
        {change !== null && change !== 0 && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${change > 0 ? "bg-brand-light text-brand-dark" : "bg-slate-100 text-slate-600"}`}>{change > 0 ? "▲" : "▼"} {Math.abs(change)}%</span>}
      </div>
      <div className="mt-3 flex h-14 items-end gap-[3px]" role="img" aria-label={t("views.chartLabel", { n: data.total })}>
        {data.series.map((d) => (
          <span key={d.day} title={`${d.day}: ${d.views}`} className={`flex-1 rounded-sm ${d.views ? "bg-brand" : "bg-slate-200"}`}
            style={{ height: `${Math.max(6, (d.views / max) * 100)}%` }} />))}
      </div>
      <p className="mt-2 text-xs text-slate-500">{t("views.total30", { n: data.total })}</p>
      {hint && <p className="mt-2 text-xs">{hint}</p>}
    </section>
  );
}
