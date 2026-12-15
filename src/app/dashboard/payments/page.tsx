import Link from "next/link";
import { pageUser } from "@/lib/session-guard";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";
import { formatMoney } from "@/lib/validators";
import { Empty, StatusBadge } from "@/components/ui";
import { paymentHistory, totals } from "@/lib/payments/history";

export async function generateMetadata() { return { title: (await getT())("paymentsPage.title"), robots: { index: false } }; }
export const dynamic = "force-dynamic";

const badge = (s: string, provider: string) => s === "completed" ? "accepted" : s === "refunded" ? "withdrawn" : s === "failed" ? "rejected" : provider === "manual" ? "submitted" : "viewed";

export default async function PaymentsPage() {
  const [user, t, locale] = await Promise.all([pageUser(), getT(), getLocale()]);
  const isFl = user.primaryRole === "freelancer";
  const rows = await paymentHistory(user, isFl ? "freelancer" : "client");
  const sums = totals(rows);
  const statusLabel = (s: string, provider: string) => t(s === "pending" && provider === "manual" ? "paymentsPage.st_review" : `paymentsPage.st_${s}`);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{t("paymentsPage.title")}</h1>
        {rows.length > 0 && <a href="/api/me/payments" className="btn-secondary no-underline">{t("paymentsPage.download")}</a>}
      </div>
      <p className="max-w-3xl text-sm">{t(isFl ? "paymentsPage.introFreelancer" : "paymentsPage.introClient")}</p>

      {Object.keys(sums).length > 0 && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(sums).map(([cur, s]) => (isFl ? [
        [t("paymentsPage.earned"), formatMoney(s.net, cur), t("paymentsPage.earnedHint")],
        [t("paymentsPage.waiting"), formatMoney(s.waiting, cur), t("paymentsPage.waitingHint")],
      ] : [
        [t("paymentsPage.paid"), formatMoney(s.paid, cur), t("paymentsPage.paidHint", { n: s.count })],
        [t("paymentsPage.waiting"), formatMoney(s.waiting, cur), t("paymentsPage.waitingHint")],
      ]).concat(s.refunded ? [[t("paymentsPage.refunded"), formatMoney(s.refunded, cur), ""]] : []).map(([label, value, hint]) => (
        <div key={cur + label} className="card p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-navy">{value}</p>{hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}</div>
      )))}</div>}

      {rows.length ? <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-canvas text-xs uppercase text-slate-500"><tr>
            <th scope="col" className="p-3">{t("paymentsPage.date")}</th><th scope="col" className="p-3">{t("paymentsPage.for")}</th>
            <th scope="col" className="p-3">{t("paymentsPage.method")}</th><th scope="col" className="p-3 text-right">{t(isFl ? "paymentsPage.youReceive" : "paymentsPage.amount")}</th>
            <th scope="col" className="p-3">{t("paymentsPage.status")}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{rows.map((r) => (
            <tr key={r.id}>
              <td className="p-3 whitespace-nowrap">{formatDate(r.verifiedAt ?? r.createdAt, locale)}</td>
              <td className="p-3"><Link href={`/dashboard/contracts/${r.contractId}`} className="font-semibold text-brand">{r.contractTitle}</Link>
                {r.milestone && <span className="block text-xs text-slate-500">{r.milestone}</span>}
                <span className="block text-xs text-slate-500">{isFl ? r.client : r.freelancer}</span></td>
              <td className="p-3">{r.provider === "manual" ? r.account : "Chapa"}{(r.reference || r.providerReference) && <span className="block font-mono text-xs text-slate-500">{r.reference ?? r.providerReference}</span>}</td>
              <td className="p-3 text-right whitespace-nowrap">{formatMoney(isFl ? (r.freelancerNet ?? r.amount) : r.amount, r.currency)}
                {!isFl && r.feeAmount && <span className="block text-xs text-slate-500">{t("paymentsPage.inclFee")}</span>}
                {isFl && r.feePercent && <span className="block text-xs text-slate-500">{t("paymentsPage.afterFee", { pct: Number(r.feePercent) })}</span>}</td>
              <td className="p-3"><StatusBadge status={badge(r.status, r.provider)} label={statusLabel(r.status, r.provider)} />
                {r.status === "refunded" && r.refundReference && <span className="block font-mono text-xs text-slate-500">{r.refundReference}</span>}
                {(r.status === "completed" || r.status === "refunded") && <a href={`/receipt/${r.id}`} className="mt-1 block text-xs font-semibold text-brand">{t("receipt.view")}</a>}
                {r.status === "failed" && r.reviewNote && !isFl && <span className="block text-xs text-slate-500">{r.reviewNote}</span>}</td>
            </tr>))}</tbody>
        </table></div>
        : <Empty title={t("paymentsPage.empty")}><p className="text-sm">{t(isFl ? "paymentsPage.emptyFreelancer" : "paymentsPage.emptyClient")}</p></Empty>}
      <p className="text-xs text-slate-500">{t("paymentsPage.payoutNote")}</p>
    </div>
  );
}
