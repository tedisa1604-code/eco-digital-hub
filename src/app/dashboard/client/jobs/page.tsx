import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney } from "@/lib/validators";
import { getT } from "@/i18n/server";
import { Empty, StatusBadge, timeAgo } from "@/components/ui";

export const dynamic = "force-dynamic";
export default async function MyJobs() {
  const [user, t] = await Promise.all([pageUser("client"), getT()]);
  const j = schema.jobs;
  const jobs = await db.select({ id: j.id, title: j.title, status: j.status, budgetMin: j.budgetMin, budgetMax: j.budgetMax, currency: j.currency,
    createdAt: j.createdAt, removed: j.removedByAdmin,
    proposals: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status <> 'withdrawn')`,
    unseen: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status = 'submitted')` })
    .from(j).where(eq(j.clientId, user.id)).orderBy(desc(j.createdAt));
  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4"><h1 className="text-2xl">{t("myJobs.title")}</h1><Link href="/dashboard/client/jobs/new" className="btn-primary no-underline">{t("myJobs.postJob")}</Link></div>
      {jobs.length ? (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-start text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-4">{t("myJobs.job")}</th><th scope="col" className="p-4">{t("myJobs.status")}</th><th scope="col" className="p-4">{t("myJobs.budget")}</th><th scope="col" className="p-4">{t("myJobs.proposals")}</th><th scope="col" className="p-4">{t("myJobs.created")}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{jobs.map((x) => (
              <tr key={x.id}><td className="p-4"><Link href={`/dashboard/client/jobs/${x.id}`} className="font-semibold text-navy">{x.title}</Link>{x.removed && <span className="badge ms-2 bg-red-100 text-red-800">{t("myJobs.removed")}</span>}</td>
                <td className="p-4"><StatusBadge status={x.status} label={t(`labels.jobStatus.${x.status}`)} /></td>
                <td className="p-4">{formatMoney(x.budgetMin, x.currency)}–{formatMoney(x.budgetMax, x.currency)}</td>
                <td className="p-4">{x.proposals}{x.unseen > 0 && <span className="badge ms-2 bg-gold text-navy">{t("myJobs.newCount", { n: x.unseen })}</span>}</td>
                <td className="p-4">{timeAgo(x.createdAt, t)}</td></tr>))}</tbody>
          </table>
        </div>
      ) : <Empty title={t("myJobs.emptyTitle")}><Link href="/dashboard/client/jobs/new" className="font-semibold text-brand">{t("myJobs.emptyLink")}</Link> {t("myJobs.emptyBody")}</Empty>}
    </div>
  );
}
