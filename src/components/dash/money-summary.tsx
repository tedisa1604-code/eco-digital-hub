import Link from "next/link";
import { formatMoney } from "@/lib/validators";

type T = (k: string, v?: Record<string, string | number>) => string;
type Props = { title: string; total: string; waiting?: string | null; months: { month: string; amount: number }[]; currency: string; locale: string; t: T; empty: string };

/** Dashboard card: total received/spent, money still being checked, and a 6-month bar chart. */
export function MoneySummary({ title, total, waiting, months, currency, locale, t, empty }: Props) {
  const max = Math.max(1, ...months.map((m) => m.amount));
  const has = months.some((m) => m.amount > 0);
  const label = (m: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : `${locale}-ET`, { month: "short", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm" aria-labelledby="money-h">
      <h2 id="money-h" className="text-base">{title}</h2>
      <p className="mt-2 text-2xl font-semibold text-navy">{total}</p>
      {waiting && <p className="text-xs text-slate-500">{t("money.waiting", { amount: waiting })}</p>}
      {has ? (
        <div className="mt-4 flex h-24 items-end gap-2" role="img" aria-label={months.map((m) => `${label(m.month)}: ${formatMoney(m.amount, currency)}`).join(", ")}>
          {months.map((m) => (
            <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className={`w-full rounded-t ${m.amount ? "bg-brand" : "bg-slate-200"}`} style={{ height: `${Math.max(4, (m.amount / max) * 100)}%` }} title={formatMoney(m.amount, currency)} />
              <span className="text-[10px] text-slate-500">{label(m.month)}</span>
            </div>))}
        </div>) : <p className="mt-2">{empty}</p>}
      <Link href="/dashboard/payments" className="mt-3 inline-block font-semibold text-brand">{t("money.history")}</Link>
    </section>
  );
}
