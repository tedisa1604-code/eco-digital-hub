import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney, LABELS } from "@/lib/validators";
import { Empty, StatusBadge, timeAgo } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function MyProposals() {
  const user = await pageUser("freelancer");
  const p = schema.proposals;
  const rows = await db.select({ id: p.id, status: p.status, bid: p.bidAmount, cur: p.currency, days: p.deliveryDays, createdAt: p.createdAt, jobId: schema.jobs.id, title: schema.jobs.title })
    .from(p).innerJoin(schema.jobs, eq(schema.jobs.id, p.jobId)).where(eq(p.freelancerId, user.id)).orderBy(desc(p.createdAt));
  return (<div><h1 className="mb-6 text-2xl">My proposals</h1>
    {rows.length ? <div className="card overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-4">Job</th><th scope="col" className="p-4">Your bid</th><th scope="col" className="p-4">Status</th><th scope="col" className="p-4">Submitted</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r) => (
        <tr key={r.id}><td className="p-4"><Link href={`/jobs/${r.jobId}`} className="font-semibold text-navy">{r.title}</Link></td>
          <td className="p-4">{formatMoney(r.bid, r.cur)} · {r.days} days</td><td className="p-4"><StatusBadge status={r.status} label={LABELS.proposalStatus[r.status]} /></td>
          <td className="p-4">{timeAgo(r.createdAt)}</td></tr>))}</tbody></table></div>
      : <Empty title="No proposals yet"><Link href="/jobs" className="font-semibold text-brand">Find work</Link> and submit your first proposal.</Empty>}
  </div>);
}
