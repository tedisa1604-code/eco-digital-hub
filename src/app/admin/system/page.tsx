import { LOCALES, LOCALE_NAMES } from "@/i18n/config";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getT, getLocale } from "@/i18n/server";
import { formatDateTime } from "@/i18n/dates";
import { emailConfigured } from "@/lib/email";
import { emailVerificationRequired } from "@/lib/auth";
import { chapaEnabled, chapaTestMode } from "@/lib/payments/chapa";
import { Empty } from "@/components/ui";

export const dynamic = "force-dynamic";
export async function generateMetadata() { return { title: (await getT())("adminSystem.title") }; }

export default async function AdminSystem() {
  const [, t, locale] = await Promise.all([pageUser("admin"), getT(), getLocale()]);
  const day = new Date(Date.now() - 864e5), week = new Date(Date.now() - 7 * 864e5);
  const a = schema.auditLogs;
  const [langs, [accounts], [failed24], suspicious, recentFailed, [db0]] = await Promise.all([
    db.select({ lang: schema.users.preferredLanguage, n: count() }).from(schema.users).groupBy(schema.users.preferredLanguage),
    db.select({ n: count() }).from(schema.paymentAccounts).where(eq(schema.paymentAccounts.isActive, true)),
    db.select({ n: count() }).from(a).where(and(eq(a.action, "auth.login_failed"), gte(a.createdAt, day))),
    // Many failed sign-ins from one address in the past week: likely password guessing.
    db.select({ ip: a.ip, n: count() }).from(a).where(and(eq(a.action, "auth.login_failed"), gte(a.createdAt, week)))
      .groupBy(a.ip).having(sql`count(*) >= 10`).orderBy(desc(count())).limit(20),
    db.select({ at: a.createdAt, ip: a.ip, meta: a.meta }).from(a).where(eq(a.action, "auth.login_failed")).orderBy(desc(a.createdAt)).limit(15),
    db.execute(sql`select pg_size_pretty(pg_database_size(current_database())) as size`).then((r) => (r as unknown as { rows?: { size: string }[] }).rows ?? (r as unknown as { size: string }[])),
  ]);
  const ok = (on: boolean, yes: string, no: string) => <span className={`badge ${on ? "bg-brand-light text-brand-dark" : "bg-gold/25 text-navy"}`}>{on ? yes : no}</span>;
  const rows: [string, React.ReactNode, string][] = [
    [t("adminSystem.email"), ok(emailConfigured(), t("adminSystem.on"), t("adminSystem.off")), t(emailConfigured() ? "adminSystem.emailOn" : "adminSystem.emailOff")],
    [t("adminSystem.verification"), ok(emailVerificationRequired(), t("adminSystem.required"), t("adminSystem.notRequired")), t("adminSystem.verificationHint")],
    [t("adminSystem.chapa"), ok(chapaEnabled(), chapaEnabled() && chapaTestMode() ? t("adminSystem.test") : t("adminSystem.on"), t("adminSystem.off")), t("adminSystem.chapaHint")],
    [t("adminSystem.manual"), ok(accounts.n > 0, t("adminSystem.accounts", { n: accounts.n }), t("adminSystem.off")), t("adminSystem.manualHint")],
    [t("adminSystem.storage"), ok(true, (process.env.STORAGE_DRIVER || (process.env.RENDER ? "db" : "disk")) === "db" ? t("adminSystem.inDb") : t("adminSystem.onDisk"), ""), t("adminSystem.storageHint")],
    [t("adminSystem.database"), ok(true, db0?.size ?? "?", ""), t("adminSystem.backupHint")],
  ];
  return (<div className="max-w-4xl space-y-6">
    <h1 className="text-2xl">{t("adminSystem.title")}</h1>
    <section className="card divide-y divide-slate-100">{rows.map(([label, badge, hint]) => (
      <div key={label} className="grid gap-1 p-4 sm:grid-cols-[200px_auto_1fr] sm:items-center sm:gap-4"><p className="font-semibold text-navy">{label}</p><div>{badge}</div><p className="text-sm">{hint}</p></div>))}</section>
    <section className="card space-y-3 p-5"><h2 className="text-lg">{t("adminSystem.backupTitle")}</h2>
      <p className="text-sm">{t("adminSystem.backupBody")}</p>
      <a href="/api/admin/backup" className="btn-secondary inline-flex no-underline">{t("adminSystem.backupDownload")}</a></section>
    <section className="card p-5"><h2 className="mb-3 text-lg">{t("adminSystem.languages")}</h2>
      <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-sm">{[...LOCALES, null].map((l) => <li key={String(l)} className="rounded-lg bg-canvas p-3"><p className="text-slate-500">{l ? LOCALE_NAMES[l] : t("adminSystem.langUnset")}</p>
        <p className="text-xl font-bold text-navy">{langs.find((x) => x.lang === l)?.n ?? 0}</p></li>)}</ul></section>
    <section className="card space-y-3 p-5"><h2 className="text-lg">{t("adminSystem.security")}</h2>
      <p className="text-sm">{t("adminSystem.failed24", { n: failed24.n })}</p>
      {suspicious.length > 0 && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800"><p className="font-semibold">{t("adminSystem.suspicious")}</p>
        <ul className="mt-1 list-disc ps-5">{suspicious.map((s) => <li key={String(s.ip)}><span className="font-mono">{s.ip ?? "?"}</span> · {s.n}</li>)}</ul></div>}
      {recentFailed.length ? <ul className="divide-y divide-slate-100 text-sm">{recentFailed.map((r, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
        <span className="font-mono text-xs">{r.ip ?? "?"}</span><span className="text-xs">{(r.meta as { email?: string } | null)?.email ?? ""}</span><span className="text-xs text-slate-500">{formatDateTime(r.at, locale)}</span></li>)}</ul>
        : <Empty title={t("adminSystem.noFailed")} />}
    </section>
  </div>);
}
