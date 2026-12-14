import Link from "next/link";
import { count, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Stat, StatusBadge, timeAgo } from "@/components/ui";
import { getT } from "@/i18n/server";
import { chapaEnabled, chapaTestMode } from "@/lib/payments/chapa";

export const dynamic = "force-dynamic";
export default async function AdminOverview() {
  const [, t] = await Promise.all([pageUser("admin"), getT()]);
  const u = schema.users, j = schema.jobs;
  const week = new Date(Date.now() - 7 * 864e5);
  const [[openDisputes], [paid]] = await Promise.all([db.select({ n: count() }).from(schema.disputes).where(sql`${schema.disputes.status} in ('open','under_review')`),
    db.select({ n: count() }).from(schema.payments).where(eq(schema.payments.status, "completed"))]);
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
    <h1 className="text-2xl">{t("admin.overviewTitle")}</h1>
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label={t("admin.totalUsers")} value={users.n} hint={t("admin.newThisWeek", { n: newUsers.n })} /><Stat label={t("admin.clients")} value={clients.n} /><Stat label={t("admin.freelancers")} value={fls.n} />
      <Stat label={t("admin.awaitingVerification")} value={pendingVerify.n} hint={t("admin.withProfile")} />
      <Stat label={t("admin.openJobs")} value={openJobs.n} /><Stat label={t("admin.proposals")} value={proposals.n} /><Stat label={t("admin.contracts")} value={contracts.n} hint={t("admin.openDisputes", { n: openDisputes.n })} />
      {chapaEnabled() ? <Stat label={t("admin.payments")} value={paid.n} hint={t(chapaTestMode() ? "admin.chapaTest" : "admin.chapaLive")} />
        : <Stat label={t("admin.payments")} value={t("admin.notLive")} hint={t("admin.noProvider")} />}
    </div>
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="card p-5" aria-labelledby="nu-h"><div className="mb-3 flex justify-between"><h2 id="nu-h" className="text-lg">{t("admin.newestUsers")}</h2><Link href="/admin/users" className="text-sm text-brand">{t("admin.allUsers")}</Link></div>
        <ul className="divide-y divide-slate-100 text-sm">{recentUsers.map((r) => <li key={r.id} className="flex items-center justify-between gap-2 py-2"><span><span className="font-semibold text-navy">{r.name}</span> · {r.email}</span><span className="flex shrink-0 items-center gap-2 whitespace-nowrap"><StatusBadge status={r.role} label={t(`labels.role.${r.role}`)} /> {timeAgo(r.at, t)}</span></li>)}</ul></section>
      <section className="card p-5" aria-labelledby="ac-h"><div className="mb-3 flex justify-between"><h2 id="ac-h" className="text-lg">{t("admin.recentActivity")}</h2><Link href="/admin/audit" className="text-sm text-brand">{t("admin.auditLog")}</Link></div>
        <ul className="divide-y divide-slate-100 text-sm">{activity.map((a, i) => <li key={i} className="flex justify-between gap-2 py-2"><span><code className="text-xs">{a.action}</code> · {a.who ?? t("admin.system")}</span><span className="shrink-0">{timeAgo(a.at, t)}</span></li>)}</ul></section>
    </div>
  </div>);
}
