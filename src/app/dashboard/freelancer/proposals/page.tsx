import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney } from "@/lib/validators";
import { getT } from "@/i18n/server";
import { Empty, StatusBadge, timeAgo } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function MyProposals({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sent = (await searchParams).sent === "1";
  const [user, t] = await Promise.all([pageUser("freelancer"), getT()]);
  const p = schema.proposals;
  const rows = await db.select({ id: p.id, status: p.status, bid: p.bidAmount, cur: p.currency, days: p.deliveryDays, createdAt: p.createdAt, jobId: schema.jobs.id, title: schema.jobs.title })
    .from(p).innerJoin(schema.jobs, eq(schema.jobs.id, p.jobId)).where(eq(p.freelancerId, user.id)).orderBy(desc(p.createdAt));
  return (<div><h1 className="mb-6 text-2xl">{t("proposalsPage.title")}</h1>
    {sent && <p role="status" className="mb-4 rounded-lg border border-brand/30 bg-brand-light px-4 py-3 text-sm text-brand-dark">{t("proposalsPage.sent")}</p>}
    {rows.length ? <div className="card overflow-x-auto"><table className="w-full min-w-[600px] text-start text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-4">{t("proposalsPage.job")}</th><th scope="col" className="p-4">{t("proposalsPage.yourBid")}</th><th scope="col" className="p-4">{t("proposalsPage.status")}</th><th scope="col" className="p-4">{t("proposalsPage.submitted")}</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r) => (
        <tr key={r.id}><td className="p-4"><Link href={`/jobs/${r.jobId}`} className="font-semibold text-navy">{r.title}</Link></td>
          <td className="p-4">{t("proposalsPage.bid", { amount: formatMoney(r.bid, r.cur), days: r.days })}</td><td className="p-4"><StatusBadge status={r.status} label={t(`labels.proposalStatus.${r.status}`)} /></td>
          <td className="p-4">{timeAgo(r.createdAt, t)}</td></tr>))}</tbody></table></div>
      : <Empty title={t("proposalsPage.emptyTitle")}><Link href="/jobs" className="font-semibold text-brand">{t("proposalsPage.emptyLink")}</Link> {t("proposalsPage.emptyBody")}</Empty>}
  </div>);
}
