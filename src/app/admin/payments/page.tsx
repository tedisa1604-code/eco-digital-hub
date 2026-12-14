import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getT } from "@/i18n/server";
import { formatMoney } from "@/lib/validators";
import { Alert, Empty, StatusBadge, timeAgo } from "@/components/ui";
import { PROVIDERS } from "@/lib/payments/providers";
import { AccountForm, AccountToggle, ReviewPayment } from "@/components/admin/payments";

export const dynamic = "force-dynamic";

export default async function AdminPayments() {
  const [, t] = await Promise.all([pageUser("admin"), getT()]);
  const p = schema.payments;
  const queue = await db.select({ p, provider: schema.paymentAccounts.provider, accNo: schema.paymentAccounts.accountNumber, title: schema.contracts.title, client: schema.users.fullName, email: schema.users.email })
    .from(p).leftJoin(schema.paymentAccounts, eq(schema.paymentAccounts.id, p.paymentAccountId))
    .leftJoin(schema.contracts, eq(schema.contracts.id, p.contractId)).innerJoin(schema.users, eq(schema.users.id, p.payerId))
    .where(eq(p.provider, "manual")).orderBy(desc(p.createdAt)).limit(100);
  const pending = queue.filter((q) => q.p.status === "pending");
  const recent = queue.filter((q) => q.p.status !== "pending").slice(0, 20);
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
              {x.contractId && <p><Link href={`/dashboard/contracts/${x.contractId}`} className="text-brand">{title}</Link></p>}
              <p className="text-xs text-slate-500">{timeAgo(x.createdAt, t)}</p>
              <div className="pt-2"><ReviewPayment id={x.id} /></div>
            </div>
            <a href={`/api/payments/${x.id}/proof`} target="_blank" rel="noopener" className="block overflow-hidden rounded-lg ring-1 ring-slate-200">
              {x.proofMime?.startsWith("image/") ? <img src={`/api/payments/${x.id}/proof`} alt={t("adminPay.receiptAlt")} className="max-h-72 w-full object-contain bg-slate-50" />
                : <span className="flex h-40 items-center justify-center bg-slate-50 font-semibold text-brand">PDF · {t("manualPay.viewReceipt")}</span>}
            </a>
          </li>))}</ul> : <Empty title={t("adminPay.noQueue")} />}
      </section>

      {recent.length > 0 && <section><h2 className="mb-2 text-lg">{t("adminPay.recent")}</h2>
        <ul className="card divide-y divide-slate-100 text-sm">{recent.map(({ p: x, provider, client }) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 p-3"><span>{formatMoney(x.amount, x.currency)} · {provider} · <span className="font-mono">{x.payerReference}</span> · {client}</span>
            <span className="flex items-center gap-2"><StatusBadge status={x.status === "completed" ? "accepted" : "rejected"} label={t(x.status === "completed" ? "adminPay.approved" : "adminPay.rejected")} />
              <a href={`/api/payments/${x.id}/proof`} target="_blank" rel="noopener" className="text-xs text-brand">{t("manualPay.viewReceipt")}</a></span></li>))}</ul></section>}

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
