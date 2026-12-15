import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { timeAgo } from "@/components/ui";
import { ChangePasswordForm, DeleteAccount, SignOutEverywhere } from "@/components/dash/profile-forms";
import { getT } from "@/i18n/server";
import { TwoFactorSettings } from "@/components/dash/two-factor";
export const dynamic = "force-dynamic";
export default async function Security() {
  const [user, t] = await Promise.all([pageUser(), getT()]);
  const sessions = await db.select().from(schema.sessions).where(eq(schema.sessions.userId, user.id)).orderBy(desc(schema.sessions.createdAt));
  const [tf] = await db.select({ on: schema.users.totpEnabledAt, rc: schema.users.totpRecovery }).from(schema.users).where(eq(schema.users.id, user.id));
  return (<div className="max-w-3xl space-y-6">
    <h1 className="text-2xl">{t("security.title")}</h1>
    <section className="card p-6" aria-labelledby="pw-h"><h2 id="pw-h" className="mb-4 text-lg">{t("security.changePassword")}</h2><ChangePasswordForm /></section>
    <section className="card p-6" aria-labelledby="tf-h"><h2 id="tf-h" className="mb-4 text-lg">{t("twoFactor.title")}</h2>
      <TwoFactorSettings enabled={!!tf?.on} recoveryLeft={tf?.rc?.length ?? 0} /></section>
    <section className="card p-6" aria-labelledby="ss-h"><h2 id="ss-h" className="mb-4 text-lg">{t("security.devices")}</h2>
      <ul className="mb-4 divide-y divide-slate-100 text-sm">{sessions.map((s) => <li key={s.id} className="py-2"><p className="break-all text-navy">{s.userAgent?.slice(0, 90) ?? t("security.unknownDevice")}</p><p className="text-xs text-slate-500">{t("security.deviceMeta", { ip: s.ip, ago: timeAgo(s.createdAt, t) })}</p></li>)}</ul>
      <SignOutEverywhere /></section>
    <section className="card space-y-3 p-6" aria-labelledby="pd-h"><h2 id="pd-h" className="text-lg">{t("privacy.title")}</h2>
      <p className="text-sm">{t("privacy.exportBody")}</p>
      <a href="/api/me/export" className="btn-secondary inline-flex no-underline">{t("privacy.export")}</a></section>
    {!user.roles.includes("admin") && <section className="card space-y-3 border-red-200 p-6" aria-labelledby="del-h"><h2 id="del-h" className="text-lg text-red-800">{t("privacy.deleteTitle")}</h2>
      <p className="text-sm">{t("privacy.deleteBody")}</p><DeleteAccount /></section>}
  </div>);
}
