import Link from "next/link";
import { and, count, desc, eq, gte, ne, sql, sum } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Stat, StatusBadge, timeAgo } from "@/components/ui";
import { getT, getLocale } from "@/i18n/server";
import { monthlyActivity, operationsFigures } from "@/lib/analytics";
import { ActivityCharts } from "@/components/admin/activity-charts";
import { chapaEnabled, chapaTestMode } from "@/lib/payments/chapa";

export const dynamic = "force-dynamic";
export default async function AdminOverview() {
  const [, t, locale] = await Promise.all([pageUser("admin"), getT(), getLocale()]);
  const [monthly, ops] = await Promise.all([monthlyActivity(), operationsFigures()]);
  const monthLabel = (m: string) => m ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : `${locale}-ET`, { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`)) : "";
  const u = schema.users, j = schema.jobs;
  const week = new Date(Date.now() - 7 * 864e5);
  const day = new Date(Date.now() - 864e5);
  const [[openDisputes], [paid], [completed], [pendingProps], [orgs], [awaitingPay], [failedLogins], activeAccounts] = await Promise.all([
    db.select({ n: count() }).from(schema.disputes).where(sql`${schema.disputes.status} in ('open','under_review')`),
    db.select({ n: count(), fees: sum(schema.payments.feeAmount), total: sum(schema.payments.amount) }).from(schema.payments).where(eq(schema.payments.status, "completed")),
    db.select({ n: count() }).from(schema.contracts).where(eq(schema.contracts.status, "completed")),
    db.select({ n: count() }).from(schema.proposals).where(sql`${schema.proposals.status} in ('submitted','viewed','shortlisted','interviewing')`),
    db.select({ n: count() }).from(schema.clientProfiles).where(and(ne(schema.clientProfiles.clientType, "individual"))),
    db.select({ n: count() }).from(schema.payments).where(and(eq(schema.payments.status, "pending"), eq(schema.payments.provider, "manual"))),
    db.select({ n: count() }).from(schema.auditLogs).where(and(eq(schema.auditLogs.action, "auth.login_failed"), gte(schema.auditLogs.createdAt, day))),
    db.select({ n: count() }).from(schema.paymentAccounts).where(eq(schema.paymentAccounts.isActive, true)),
  ]);
  const paymentsLive = chapaEnabled() || activeAccounts[0].n > 0;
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
    {awaitingPay.n > 0 && <p className="rounded-lg bg-gold/20 p-3 text-sm text-navy"><Link href="/admin/payments" className="font-semibold">{t("admin.payQueueAlert", { n: awaitingPay.n })}</Link></p>}
    {failedLogins.n >= 20 && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800"><Link href="/admin/system" className="font-semibold">{t("admin.securityAlert", { n: failedLogins.n })}</Link></p>}
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label={t("admin.totalUsers")} value={users.n} hint={t("admin.newThisWeek", { n: newUsers.n })} /><Stat label={t("admin.clients")} value={clients.n} /><Stat label={t("admin.freelancers")} value={fls.n} />
      <Stat label={t("admin.awaitingVerification")} value={pendingVerify.n} hint={t("admin.withProfile")} />
      <Stat label={t("admin.openJobs")} value={openJobs.n} /><Stat label={t("admin.proposals")} value={proposals.n} /><Stat label={t("admin.contracts")} value={contracts.n} hint={t("admin.openDisputes", { n: openDisputes.n })} />
      <Stat label={t("admin.completedProjects")} value={completed.n} /><Stat label={t("admin.pendingProposals")} value={pendingProps.n} />
      <Stat label={t("admin.organizations")} value={orgs.n} hint={t("admin.organizationsHint")} />
      {paymentsLive ? <Stat label={t("admin.payments")} value={paid.n} hint={chapaEnabled() ? t(chapaTestMode() ? "admin.chapaTest" : "admin.chapaLive") : t("admin.manualOnly")} />
        : <Stat label={t("admin.payments")} value={t("admin.notLive")} hint={t("admin.noProvider")} />}
      <Stat label={t("admin.revenue")} value={`ETB ${Number(paid.fees ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`} hint={t("admin.revenueHint", { total: `ETB ${Number(paid.total ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}` })} />
      <Stat label={t("admin.awaitingPayment")} value={awaitingPay.n} hint={t("admin.awaitingPaymentHint")} />
      <Stat label={t("admin.failedLogins")} value={failedLogins.n} hint={t("admin.last24h")} />
      <Stat label={t("analytics.payoutsWaiting")} value={ops.payoutsOpen} hint={`ETB ${ops.payoutsAmount.toLocaleString("en-US")}`} />
      <Stat label={t("analytics.paidOut")} value={`ETB ${ops.paidOut.toLocaleString("en-US")}`} />
      <Stat label={t("analytics.activeContracts")} value={ops.activeContracts} />
      <Stat label={t("analytics.openReports")} value={ops.openReports} hint={t("analytics.moderators", { n: ops.moderators })} />
    </div>
    <ActivityCharts rows={monthly} t={t} monthLabel={monthLabel} />
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="card min-w-0 p-5" aria-labelledby="nu-h"><div className="mb-3 flex justify-between"><h2 id="nu-h" className="text-lg">{t("admin.newestUsers")}</h2><Link href="/admin/users" className="text-sm text-brand">{t("admin.allUsers")}</Link></div>
        <ul className="divide-y divide-slate-100 text-sm">{recentUsers.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="min-w-0 [overflow-wrap:anywhere]"><span className="font-semibold text-navy">{r.name}</span> · {r.email}</span><span className="flex shrink-0 items-center gap-2 whitespace-nowrap"><StatusBadge status={r.role} label={t(`labels.role.${r.role}`)} /> {timeAgo(r.at, t)}</span></li>)}</ul></section>
      <section className="card min-w-0 p-5" aria-labelledby="ac-h"><div className="mb-3 flex justify-between"><h2 id="ac-h" className="text-lg">{t("admin.recentActivity")}</h2><Link href="/admin/audit" className="text-sm text-brand">{t("admin.auditLog")}</Link></div>
        <ul className="divide-y divide-slate-100 text-sm">{activity.map((a, i) => <li key={i} className="flex justify-between gap-2 py-2"><span className="min-w-0 [overflow-wrap:anywhere]"><code className="text-xs">{a.action}</code> · {a.who ?? t("admin.system")}</span><span className="shrink-0">{timeAgo(a.at, t)}</span></li>)}</ul></section>
    </div>
  </div>);
}
