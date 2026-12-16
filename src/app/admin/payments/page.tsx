import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getT } from "@/i18n/server";
import { formatMoney } from "@/lib/validators";
import { Alert, Empty, StatusBadge, timeAgo } from "@/components/ui";
import { PROVIDERS } from "@/lib/payments/providers";
import { AccountForm, AccountToggle, RefundPayment, ReviewPayment } from "@/components/admin/payments";
import { paymentHistory, totals } from "@/lib/payments/history";
import { getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";

export const dynamic = "force-dynamic";

const STATUSES = ["completed", "pending", "failed", "refunded"] as const;
export default async function AdminPayments({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [admin, t, locale, sp] = await Promise.all([pageUser("admin"), getT(), getLocale(), searchParams]);
  const all = await paymentHistory(admin, "admin");
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status : undefined;
  const list = (status ? all.filter((r) => r.status === status) : all).slice(0, 100);
  const sums = totals(all);
  const p = schema.payments;
  const queue = await db.select({ p, provider: schema.paymentAccounts.provider, accNo: schema.paymentAccounts.accountNumber, title: schema.contracts.title, client: schema.users.fullName, email: schema.users.email })
    .from(p).leftJoin(schema.paymentAccounts, eq(schema.paymentAccounts.id, p.paymentAccountId))
    .leftJoin(schema.contracts, eq(schema.contracts.id, p.contractId)).innerJoin(schema.users, eq(schema.users.id, p.payerId))
    .where(eq(p.provider, "manual")).orderBy(desc(p.createdAt)).limit(100);
  const pending = queue.filter((q) => q.p.status === "pending");
  const accounts = await db.select().from(schema.paymentAccounts).orderBy(asc(schema.paymentAccounts.sortOrder), asc(schema.paymentAccounts.id));
  const acc = (a: (typeof accounts)[number]) => ({ ...a, hasLogo: !!a.logoKey });
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl">{t("adminPay.title")}</h1>
      <Alert kind="info">{t("adminPay.intro")}</Alert>

      <section className="space-y-3"><h2 className="text-lg">{t("adminPay.queue", { n: pending.length })}</h2>
        {pending.length ? <ul className="space-y-3">{pending.map(({ p: x, provider, accNo, title, client, email }) => (
          <li key={x.id} className="card grid gap-4 p-5 text-sm md:grid-cols-[1fr_220px]">
            <div className="space-y-1">
              <p className="text-lg font-semibold text-navy">{formatMoney(x.amount, x.currency)}</p>
              <p>{t("adminPay.to")} <strong>{provider}</strong> <span className="font-mono">{accNo}</span></p>
              <p>{t("adminPay.reference")}: <span className="font-mono font-semibold">{x.payerReference}</span></p>
              <p>{t("adminPay.from")} {client} · {email}</p>
              {x.contractId && <p><Link href={`/dashboard/contracts/${x.contractId}`} className="text-brand underline underline-offset-2">{title}</Link></p>}
              <p className="text-xs text-slate-500">{timeAgo(x.createdAt, t)}</p>
              <div className="pt-2"><ReviewPayment id={x.id} /></div>
            </div>
            <a href={`/api/payments/${x.id}/proof`} target="_blank" rel="noopener" className="block overflow-hidden rounded-lg ring-1 ring-slate-200">
              {x.proofMime?.startsWith("image/") ? <img src={`/api/payments/${x.id}/proof`} alt={t("adminPay.receiptAlt")} className="max-h-72 w-full object-contain bg-slate-50" />
                : <span className="flex h-40 items-center justify-center bg-slate-50 font-semibold text-brand">PDF · {t("manualPay.viewReceipt")}</span>}
            </a>
          </li>))}</ul> : <Empty title={t("adminPay.noQueue")} />}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg">{t("adminPay.all")}</h2>
          <a href="/api/admin/export/payments" className="btn-secondary no-underline">{t("paymentsPage.download")}</a></div>
        <div className="grid gap-3 sm:grid-cols-3">{Object.entries(sums).flatMap(([cur, x]) => [
          [t("adminPay.received"), formatMoney(x.paid, cur)], [t("adminPay.revenue"), formatMoney(x.fees, cur)], [t("adminPay.owed"), formatMoney(x.net, cur)],
        ].map(([l, v]) => <div key={cur + l} className="card p-4"><p className="text-xs text-slate-500">{l}</p><p className="text-xl font-bold text-navy">{v}</p></div>))}</div>
        <p className="text-xs text-slate-500">{t("adminPay.totalsNote")}</p>
        <nav className="flex flex-wrap gap-2 text-sm" aria-label={t("adminPay.all")}>
          {[undefined, ...STATUSES].map((s) => <Link key={s ?? "all"} href={s ? `/admin/payments?status=${s}` : "/admin/payments"}
            className={`rounded-full px-3 py-1 no-underline ring-1 ${status === s ? "bg-brand text-white ring-brand" : "ring-slate-300 text-navy"}`}>{s ? t(`paymentsPage.st_${s}`) : t("common.all")}</Link>)}
        </nav>
        {list.length ? <div className="card overflow-x-auto"><table className="w-full min-w-[760px] text-start text-sm">
          <thead className="bg-canvas text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">{t("paymentsPage.date")}</th><th scope="col" className="p-3">{t("paymentsPage.for")}</th>
            <th scope="col" className="p-3">{t("paymentsPage.method")}</th><th scope="col" className="p-3 text-end">{t("paymentsPage.amount")}</th>
            <th scope="col" className="p-3 text-end">{t("adminPay.fee")}</th><th scope="col" className="p-3">{t("paymentsPage.status")}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{list.map((r) => <tr key={r.id} className="align-top">
            <td className="p-3 whitespace-nowrap">{formatDate(r.verifiedAt ?? r.createdAt, locale)}</td>
            <td className="p-3"><Link href={`/dashboard/contracts/${r.contractId}`} className="font-semibold text-brand">{r.contractTitle}</Link>
              <span className="block text-xs text-slate-500">{r.client} <span aria-hidden className="inline-block rtl:rotate-180">→</span> {r.freelancer}</span></td>
            <td className="p-3">{r.provider === "manual" ? r.account : "Chapa"}<span className="block font-mono text-xs text-slate-500">{r.reference ?? r.providerReference ?? r.providerRef}</span>
              {r.provider === "manual" && <a href={`/api/payments/${r.id}/proof`} target="_blank" rel="noopener" className="text-xs text-brand">{t("manualPay.viewReceipt")}</a>}</td>
            <td className="p-3 text-end whitespace-nowrap">{formatMoney(r.amount, r.currency)}</td>
            <td className="p-3 text-end whitespace-nowrap">{r.feeAmount ? formatMoney(r.feeAmount, r.currency) : "—"}</td>
            <td className="p-3"><StatusBadge status={r.status === "completed" ? "accepted" : r.status === "failed" ? "rejected" : r.status === "refunded" ? "withdrawn" : "submitted"} label={t(`paymentsPage.st_${r.status}`)} />
              {r.status === "refunded" && <span className="block font-mono text-xs text-slate-500">{r.refundReference}</span>}
              {r.status === "completed" && <div className="mt-2"><RefundPayment id={r.id} /></div>}</td>
          </tr>)}</tbody></table></div> : <Empty title={t("paymentsPage.empty")} />}
      </section>

      <section className="space-y-3"><h2 className="text-lg">{t("adminPay.accounts")}</h2>
        <p className="text-sm">{t("adminPay.accountsIntro")}</p>
        <datalist id="edh-providers">{PROVIDERS.map((p) => <option key={p.name} value={p.name} />)}</datalist>
        {accounts.length ? <ul className="space-y-3">{accounts.map((a) => (
          <li key={a.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-slate-200">
                  {a.logoKey ? <img src={`/api/payment-accounts/${a.id}/logo`} alt="" className="max-h-10 max-w-10 object-contain" /> : <span className="text-xs font-bold">{a.provider.slice(0, 3).toUpperCase()}</span>}</span>
                <div className="text-sm"><p className="font-semibold text-navy">{a.provider} · {a.currency}{!a.isActive && ` · ${t("adminPay.hidden")}`}</p><p>{a.accountName} · <span className="font-mono">{a.accountNumber}</span></p></div>
              </div>
              <AccountToggle id={a.id} isActive={a.isActive} />
            </div>
            <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-brand">{t("common.edit")}</summary><div className="mt-3"><AccountForm providers={PROVIDERS} account={acc(a)} /></div></details>
          </li>))}</ul> : <Empty title={t("adminPay.noAccounts")} />}
        <div className="card p-5"><h3 className="mb-3 text-base">{t("adminPay.addTitle")}</h3><AccountForm providers={PROVIDERS} /></div>
      </section>
    </div>
  );
}
