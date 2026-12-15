import { pageUser } from "@/lib/session-guard";
import { balances, withdrawalsFor, maskDestination, MIN_PAYOUT } from "@/lib/payouts";
import { formatMoney } from "@/lib/validators";
import { PayoutForm } from "@/components/dash/payouts";
import { Empty, StatusBadge } from "@/components/ui";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";

export const dynamic = "force-dynamic";
export async function generateMetadata() { return { title: (await getT())("payouts.title"), robots: { index: false } }; }
const badge = (s: string) => s === "paid" ? "accepted" : s === "rejected" ? "rejected" : "submitted";

/** Freelancer payouts: what is available, what is still waiting for approval, requests and their status. */
export default async function PayoutsPage() {
  const [user, t, locale] = await Promise.all([pageUser("freelancer"), getT(), getLocale()]);
  const [b, list] = await Promise.all([balances(user.id), withdrawalsFor(user.id)]);
  const cur = Object.keys(b).length ? Object.keys(b) : ["ETB"];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl">{t("payouts.title")}</h1>
      <p className="max-w-3xl text-sm">{t("payouts.intro", { etb: MIN_PAYOUT.ETB, usd: MIN_PAYOUT.USD })}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cur.flatMap((c) => {
        const x = b[c] ?? { available: 0, pending: 0, inPayout: 0, paidOut: 0 };
        return ([["available", x.available], ["pending", x.pending], ["inPayout", x.inPayout], ["paidOut", x.paidOut]] as const).map(([k, v]) => (
          <div key={c + k} className={`card p-5 ${k === "available" ? "border-brand" : ""}`}><p className="text-sm text-slate-500">{t(`payouts.${k}`)}</p>
            <p className={`mt-1 text-2xl font-bold ${k === "available" ? "text-brand" : "text-navy"}`}>{formatMoney(v, c)}</p>
            <p className="mt-1 text-xs text-slate-500">{t(`payouts.${k}Hint`)}</p></div>));
      })}</div>
      <section className="card p-5" aria-labelledby="req-h"><h2 id="req-h" className="mb-4 text-lg">{t("payouts.requestTitle")}</h2>
        {user.emailVerified ? <PayoutForm available={Object.fromEntries(Object.entries(b).map(([c, x]) => [c, x.available]))} /> : <p className="text-sm">{t("payouts.verifyFirst")}</p>}
      </section>
      <section aria-labelledby="hist-h"><h2 id="hist-h" className="mb-3 text-lg">{t("payouts.history")}</h2>
        {list.length ? <div className="card overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-canvas text-xs uppercase text-slate-500"><tr>
            <th scope="col" className="p-3">{t("paymentsPage.date")}</th><th scope="col" className="p-3">{t("payouts.to")}</th>
            <th scope="col" className="p-3 text-right">{t("payouts.amount")}</th><th scope="col" className="p-3">{t("paymentsPage.status")}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{list.map((w) => (
            <tr key={w.id}><td className="p-3 whitespace-nowrap">{formatDate(w.createdAt, locale)}</td>
              <td className="p-3">{maskDestination(w.destination)}</td>
              <td className="p-3 text-right whitespace-nowrap">{formatMoney(w.amount, w.currency)}</td>
              <td className="p-3"><StatusBadge status={badge(w.status)} label={t(`payouts.st_${w.status}`)} />
                {w.payoutReference && <span className="block font-mono text-xs text-slate-500">{w.payoutReference}</span>}
                {w.status === "rejected" && w.adminNote && <span className="block text-xs text-slate-500">{w.adminNote}</span>}</td></tr>))}</tbody></table></div>
          : <Empty title={t("payouts.none")}><p className="text-sm">{t("payouts.noneBody")}</p></Empty>}
      </section>
    </div>
  );
}
