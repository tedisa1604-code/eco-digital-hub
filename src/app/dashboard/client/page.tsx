import Link from "next/link";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney, LABELS } from "@/lib/validators";
import { Empty, Stat, StatusBadge, timeAgo } from "@/components/ui";

export const dynamic = "force-dynamic";
export default async function ClientOverview() {
  const user = await pageUser("client");
  const j = schema.jobs, p = schema.proposals;
  const mine = eq(j.clientId, user.id);
  const [[open], [drafts], [received], [unseen], [shortlisted], recent] = await Promise.all([
    db.select({ n: count() }).from(j).where(and(mine, eq(j.status, "open"))),
    db.select({ n: count() }).from(j).where(and(mine, eq(j.status, "draft"))),
    db.select({ n: count() }).from(p).innerJoin(j, eq(j.id, p.jobId)).where(and(mine, sql`${p.status} <> 'withdrawn'`)),
    db.select({ n: count() }).from(p).innerJoin(j, eq(j.id, p.jobId)).where(and(mine, eq(p.status, "submitted"))),
    db.select({ n: count() }).from(schema.shortlists).where(eq(schema.shortlists.clientId, user.id)),
    db.select({ id: p.id, status: p.status, bid: p.bidAmount, currency: p.currency, createdAt: p.createdAt, jobId: j.id, jobTitle: j.title, name: schema.users.fullName })
      .from(p).innerJoin(j, eq(j.id, p.jobId)).innerJoin(schema.users, eq(schema.users.id, p.freelancerId))
      .where(and(mine, inArray(p.status, ["submitted", "viewed", "shortlisted", "interviewing"]))).orderBy(desc(p.createdAt)).limit(8),
  ]);
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl">Welcome, {user.fullName.split(" ")[0]}</h1><p className="text-sm">Here’s what’s happening with your hiring.</p></div>
        <Link href="/dashboard/client/jobs/new" className="btn-primary no-underline">Post a job</Link>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Open jobs" value={open.n} /><Stat label="Drafts" value={drafts.n} /><Stat label="Proposals received" value={received.n} />
        <Stat label="New proposals" value={unseen.n} hint="Not yet viewed" /><Stat label="Shortlisted" value={shortlisted.n} />
      </div>
      <section aria-labelledby="rp-h">
        <h2 id="rp-h" className="mb-3 text-lg">Proposals needing attention</h2>
        {recent.length ? <ul className="card divide-y divide-slate-100">{recent.map((r) => (
          <li key={r.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-semibold text-navy">{r.name}</p><p className="text-sm">on <Link href={`/dashboard/client/jobs/${r.jobId}`} className="text-brand">{r.jobTitle}</Link> · {timeAgo(r.createdAt)}</p></div>
            <div className="flex items-center gap-3 text-sm"><span>{formatMoney(r.bid, r.currency)}</span><StatusBadge status={r.status} label={LABELS.proposalStatus[r.status]} /></div>
          </li>))}</ul> : <Empty title="No proposals waiting">New proposals on your open jobs will show up here.</Empty>}
      </section>
    </div>
  );
}
