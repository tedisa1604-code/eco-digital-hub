import Link from "next/link";
import { count, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Stat, StatusBadge, timeAgo } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function AdminOverview() {
  await pageUser("admin");
  const u = schema.users, j = schema.jobs;
  const week = new Date(Date.now() - 7 * 864e5);
  const [[openDisputes]] = await Promise.all([db.select({ n: count() }).from(schema.disputes).where(sql`${schema.disputes.status} in ('open','under_review')`)]);
  const [[users], [clients], [fls], [newUsers], [openJobs], [proposals], [contracts], [pendingVerify], recentUsers, activity] = await Promise.all([
    db.select({ n: count() }).from(u), db.select({ n: count() }).from(u).where(eq(u.primaryRole, "client")),
    db.select({ n: count() }).from(u).where(eq(u.primaryRole, "freelancer")), db.select({ n: count() }).from(u).where(gte(u.createdAt, week)),
    db.select({ n: count() }).from(j).where(eq(j.status, "open")), db.select({ n: count() }).from(schema.proposals),
    db.select({ n: count() }).from(schema.contracts),
    db.select({ n: count() }).from(schema.freelancerProfiles).where(sql`${schema.freelancerProfiles.verifiedAt} is null and ${schema.freelancerProfiles.title} is not null`),
    db.select({ id: u.id, name: u.fullName, email: u.email, role: u.primaryRole, status: u.status, at: u.createdAt }).from(u).orderBy(desc(u.createdAt)).limit(8),
    db.select({ action: schema.auditLogs.action, at: schema.auditLogs.createdAt, who: u.email }).from(schema.auditLogs).leftJoin(u, eq(u.id, schema.auditLogs.actorId)).orderBy(desc(schema.auditLogs.createdAt)).limit(10),
  ]);
  return (<div className="space-y-6">
    <h1 className="text-2xl">Platform overview</h1>
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Total users" value={users.n} hint={`${newUsers.n} new this week`} /><Stat label="Clients" value={clients.n} /><Stat label="Freelancers" value={fls.n} />
      <Stat label="Awaiting verification" value={pendingVerify.n} hint="Freelancers with a profile" />
      <Stat label="Open jobs" value={openJobs.n} /><Stat label="Proposals" value={proposals.n} /><Stat label="Contracts" value={contracts.n} hint={`${openDisputes.n} open disputes`} />
      <Stat label="Payments" value="Not live" hint="No provider connected yet" />
    </div>
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="card p-5" aria-labelledby="nu-h"><div className="mb-3 flex justify-between"><h2 id="nu-h" className="text-lg">Newest users</h2><Link href="/admin/users" className="text-sm text-brand">All users →</Link></div>
        <ul className="divide-y divide-slate-100 text-sm">{recentUsers.map((r) => <li key={r.id} className="flex items-center justify-between gap-2 py-2"><span><span className="font-semibold text-navy">{r.name}</span> · {r.email}</span><span className="flex shrink-0 items-center gap-2 whitespace-nowrap"><StatusBadge status={r.role} /> {timeAgo(r.at)}</span></li>)}</ul></section>
      <section className="card p-5" aria-labelledby="ac-h"><div className="mb-3 flex justify-between"><h2 id="ac-h" className="text-lg">Recent activity</h2><Link href="/admin/audit" className="text-sm text-brand">Audit log →</Link></div>
        <ul className="divide-y divide-slate-100 text-sm">{activity.map((a, i) => <li key={i} className="flex justify-between gap-2 py-2"><span><code className="text-xs">{a.action}</code> · {a.who ?? "system"}</span><span className="shrink-0">{timeAgo(a.at)}</span></li>)}</ul></section>
    </div>
  </div>);
}
