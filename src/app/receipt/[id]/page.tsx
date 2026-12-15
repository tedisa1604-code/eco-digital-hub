import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/validators";
import { Logo } from "@/components/logo";
import { PrintButton } from "@/components/print-button";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";

export const dynamic = "force-dynamic";
export const metadata = { title: "Receipt", robots: { index: false, follow: false } };
type Props = { params: Promise<{ id: string }> };

/** Printable receipt for a confirmed (or later refunded) payment. Only the payer, the freelancer on the contract and admins can open it. */
export default async function Receipt({ params }: Props) {
  const id = (await params).id;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/receipt/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const p = schema.payments, c = schema.contracts, m = schema.milestones, a = schema.paymentAccounts;
  const cl = alias(schema.users, "cl"), fl = alias(schema.users, "fl");
  const [r] = await db.select({ p, title: c.title, contractAmount: c.amount, clientId: c.clientId, freelancerId: c.freelancerId, milestone: m.title, milestoneAmount: m.amount,
    client: cl.fullName, clientEmail: cl.email, freelancer: fl.fullName, account: a.provider })
    .from(p).innerJoin(c, eq(c.id, p.contractId)).leftJoin(m, eq(m.id, p.milestoneId)).leftJoin(a, eq(a.id, p.paymentAccountId))
    .innerJoin(cl, eq(cl.id, c.clientId)).innerJoin(fl, eq(fl.id, c.freelancerId)).where(eq(p.id, id));
  const isAdmin = user.roles.includes("admin");
  const asClient = r?.clientId === user.id, asFreelancer = r?.freelancerId === user.id;
  if (!r || !(isAdmin || asClient || asFreelancer) || !["completed", "refunded"].includes(r.p.status)) notFound();

  const cur = r.p.currency;
  const total = Number(r.p.amount), net = Number(r.p.freelancerNet ?? r.p.amount), platform = Number(r.p.feeAmount ?? 0);
  const base = Number(r.milestoneAmount ?? r.contractAmount ?? total);
  const clientFee = Math.max(0, Math.round((total - base) * 100) / 100), freelancerFee = Math.max(0, Math.round((platform - clientFee) * 100) / 100);
  const number = `EDH-${r.p.id.slice(0, 8).toUpperCase()}`;
  const method = r.p.provider === "manual" ? (r.account ?? t("receipt.bankTransfer")) : "Chapa";
  const ref = r.p.payerReference ?? r.p.providerReference ?? r.p.providerRef;
  const showClient = isAdmin || asClient, showFreelancer = isAdmin || asFreelancer;
  const Line = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => (
    <div className={`flex justify-between gap-4 py-2 ${strong ? "border-t-2 border-navy font-semibold text-navy" : "border-t border-slate-200"}`}><dt>{k}</dt><dd className="text-right">{v}</dd></div>);
  return (
    <main className="min-h-screen bg-canvas px-4 py-10 print:bg-white print:p-0">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-sm print:shadow-none">
        <div className="flex items-start justify-between gap-4">
          <Logo />
          <div className="text-right"><p className="text-xl font-bold text-navy">{t("receipt.title")}</p><p className="font-mono text-sm">{number}</p>
            <p className="text-sm text-slate-500">{formatDate(r.p.verifiedAt ?? r.p.createdAt, locale)}</p></div>
        </div>
        {r.p.status === "refunded" && <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-900">{t("receipt.refunded", { date: r.p.refundedAt ? formatDate(r.p.refundedAt, locale) : "", ref: r.p.refundReference ?? "—" })}</p>}
        <dl className="mt-8 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs uppercase text-slate-500">{t("receipt.paidBy")}</dt><dd className="font-semibold text-navy">{r.client}</dd>{showClient && <dd className="text-slate-500">{r.clientEmail}</dd>}</div>
          <div><dt className="text-xs uppercase text-slate-500">{t("receipt.paidTo")}</dt><dd className="font-semibold text-navy">{r.freelancer}</dd><dd className="text-slate-500">{t("receipt.via")}</dd></div>
          <div className="sm:col-span-2"><dt className="text-xs uppercase text-slate-500">{t("receipt.for")}</dt><dd className="font-semibold text-navy">{r.title}{r.milestone && ` — ${r.milestone}`}</dd></div>
          <div><dt className="text-xs uppercase text-slate-500">{t("receipt.method")}</dt><dd>{method}</dd></div>
          {ref && <div><dt className="text-xs uppercase text-slate-500">{t("receipt.reference")}</dt><dd className="font-mono">{ref}</dd></div>}
        </dl>
        <dl className="mt-8 text-sm">
          <Line k={t("receipt.workAmount")} v={formatMoney(base, cur)} />
          {showClient && <Line k={t("receipt.clientFee")} v={formatMoney(clientFee, cur)} />}
          {showClient && <Line k={t("receipt.totalPaid")} v={formatMoney(total, cur)} strong={!showFreelancer} />}
          {showFreelancer && <Line k={t("receipt.freelancerFee")} v={`− ${formatMoney(freelancerFee, cur)}`} />}
          {showFreelancer && <Line k={t("receipt.freelancerGets")} v={formatMoney(net, cur)} strong />}
        </dl>
        <p className="mt-8 text-xs text-slate-500">{t("receipt.note")}</p>
        <div className="mt-6 print:hidden"><PrintButton label={t("receipt.print")} /></div>
      </div>
    </main>
  );
}
