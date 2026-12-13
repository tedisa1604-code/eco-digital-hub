import Link from "next/link";
import { and, count, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { loadAccount, loadFreelancer, completion } from "@/lib/profile";
import { formatMoney, LABELS } from "@/lib/validators";
import { Empty, Stat, StatusBadge, timeAgo } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function FreelancerOverview() {
  const user = await pageUser("freelancer");
  const p = schema.proposals; const mine = eq(p.freelancerId, user.id);
  const [u, f, [sub], [viewed], [active], [done], invites, recent] = await Promise.all([
    loadAccount(user.id), loadFreelancer(user.id),
    db.select({ n: count() }).from(p).where(and(mine, sql`${p.status} <> 'withdrawn'`)),
    db.select({ n: count() }).from(p).where(and(mine, isNotNull(p.viewedAt))),
    db.select({ n: count() }).from(schema.contracts).where(and(eq(schema.contracts.freelancerId, user.id), eq(schema.contracts.status, "active"))),
    db.select({ n: count() }).from(schema.contracts).where(and(eq(schema.contracts.freelancerId, user.id), eq(schema.contracts.status, "completed"))),
    db.select({ id: schema.invitations.id, jobId: schema.jobs.id, title: schema.jobs.title, msg: schema.invitations.message, at: schema.invitations.createdAt })
      .from(schema.invitations).innerJoin(schema.jobs, eq(schema.jobs.id, schema.invitations.jobId))
      .where(and(eq(schema.invitations.freelancerId, user.id), eq(schema.invitations.status, "pending"), eq(schema.jobs.status, "open"))).orderBy(desc(schema.invitations.createdAt)).limit(5),
    db.select({ id: p.id, status: p.status, bid: p.bidAmount, cur: p.currency, jobId: schema.jobs.id, title: schema.jobs.title, updatedAt: p.updatedAt })
      .from(p).innerJoin(schema.jobs, eq(schema.jobs.id, p.jobId)).where(mine).orderBy(desc(p.updatedAt)).limit(6),
  ]);
  const c = completion(u, f);
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl">Welcome, {user.fullName.split(" ")[0]}</h1><p className="text-sm">Your freelancing at a glance.</p></div>
        <Link href="/jobs" className="btn-primary no-underline">Find work</Link>
      </div>
      {c.pct < 80 && <div className="card flex flex-col gap-3 border-gold bg-gold/10 p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm"><strong className="text-navy">Your profile is {c.pct}% complete.</strong> Complete profiles get noticed more. Missing: {c.missing.slice(0, 3).join(", ")}.</p>
        <Link href="/dashboard/freelancer/profile" className="btn-gold shrink-0 no-underline">Complete profile</Link></div>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Proposals submitted" value={sub.n} /><Stat label="Proposals viewed" value={viewed.n} />
        <Stat label="Active contracts" value={active.n} /><Stat label="Completed jobs" value={done.n} />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Profile completion" value={`${c.pct}%`} />
        <Stat label="Total earnings" value="—" hint="Shown once payments are live" />
        <Stat label="Available balance" value="—" hint="Shown once payments are live" />
        <Stat label="Pending payments" value="—" hint="Shown once payments are live" />
      </div>
      {invites.length > 0 && <section aria-labelledby="inv-h"><h2 id="inv-h" className="mb-3 text-lg">Invitations to apply</h2>
        <ul className="card divide-y divide-slate-100">{invites.map((i) => <li key={i.id} className="p-4"><Link href={`/jobs/${i.jobId}`} className="font-semibold text-navy">{i.title}</Link>
          <p className="text-sm">{i.msg ?? "The client invited you to submit a proposal."} · {timeAgo(i.at)}</p></li>)}</ul></section>}
      <section aria-labelledby="rec-h"><h2 id="rec-h" className="mb-3 text-lg">Recent proposal activity</h2>
        {recent.length ? <ul className="card divide-y divide-slate-100">{recent.map((r) => (
          <li key={r.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
            <Link href={`/jobs/${r.jobId}`} className="font-semibold text-navy">{r.title}</Link>
            <span className="flex items-center gap-3 text-sm">{formatMoney(r.bid, r.cur)}<StatusBadge status={r.status} label={LABELS.proposalStatus[r.status]} /></span></li>))}</ul>
          : <Empty title="No proposals yet">Browse <Link href="/jobs" className="font-semibold text-brand">open jobs</Link> to get started.</Empty>}
      </section>
    </div>
  );
}
