import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney, LABELS } from "@/lib/validators";
import { Empty, StatusBadge, timeAgo } from "@/components/ui";

export const dynamic = "force-dynamic";
export default async function MyJobs() {
  const user = await pageUser("client");
  const j = schema.jobs;
  const jobs = await db.select({ id: j.id, title: j.title, status: j.status, budgetMin: j.budgetMin, budgetMax: j.budgetMax, currency: j.currency,
    createdAt: j.createdAt, removed: j.removedByAdmin,
    proposals: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status <> 'withdrawn')`,
    unseen: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status = 'submitted')` })
    .from(j).where(eq(j.clientId, user.id)).orderBy(desc(j.createdAt));
  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4"><h1 className="text-2xl">My jobs</h1><Link href="/dashboard/client/jobs/new" className="btn-primary no-underline">Post a job</Link></div>
      {jobs.length ? (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-4">Job</th><th scope="col" className="p-4">Status</th><th scope="col" className="p-4">Budget</th><th scope="col" className="p-4">Proposals</th><th scope="col" className="p-4">Created</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{jobs.map((x) => (
              <tr key={x.id}><td className="p-4"><Link href={`/dashboard/client/jobs/${x.id}`} className="font-semibold text-navy">{x.title}</Link>{x.removed && <span className="badge ml-2 bg-red-100 text-red-800">Removed</span>}</td>
                <td className="p-4"><StatusBadge status={x.status} label={LABELS.jobStatus[x.status]} /></td>
                <td className="p-4">{formatMoney(x.budgetMin, x.currency)}–{formatMoney(x.budgetMax, x.currency)}</td>
                <td className="p-4">{x.proposals}{x.unseen > 0 && <span className="badge ml-2 bg-gold text-navy">{x.unseen} new</span>}</td>
                <td className="p-4">{timeAgo(x.createdAt)}</td></tr>))}</tbody>
          </table>
        </div>
      ) : <Empty title="You haven't posted any jobs yet"><Link href="/dashboard/client/jobs/new" className="font-semibold text-brand">Post your first job</Link> to start receiving proposals.</Empty>}
    </div>
  );
}
