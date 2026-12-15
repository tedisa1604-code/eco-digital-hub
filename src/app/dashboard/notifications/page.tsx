import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Empty, timeAgo } from "@/components/ui";
import { EmailPrefs, MarkAllRead } from "@/components/dash/profile-forms";
import { getT } from "@/i18n/server";
import { PushPrefs } from "@/components/app/pwa";
export const dynamic = "force-dynamic";
export default async function Notifications() {
  const [user, t] = await Promise.all([pageUser(), getT()]);
  const [prefs] = await db.select({ on: schema.users.emailNotifications, suppressed: schema.users.emailSuppressedAt, verified: schema.users.emailVerifiedAt })
    .from(schema.users).where(eq(schema.users.id, user.id));
  const items = await db.select().from(schema.notifications).where(eq(schema.notifications.userId, user.id)).orderBy(desc(schema.notifications.createdAt)).limit(100);
  return (<div className="max-w-3xl">
    <div className="mb-6 flex items-center justify-between gap-3"><h1 className="text-2xl">{t("notificationsPage.title")}</h1>{items.some((i) => !i.readAt) && <MarkAllRead />}</div>
    <PushPrefs />
    <EmailPrefs on={prefs.on} suppressed={!!prefs.suppressed} verified={!!prefs.verified} />
    {items.length ? <ul className="card divide-y divide-slate-100">{items.map((n) => (
      <li key={n.id} className={`p-4 ${n.readAt ? "" : "bg-brand-light/50"}`}>
        <p className="font-semibold text-navy">{!n.readAt && <span className="sr-only">{t("notificationsPage.unread")} </span>}{n.link ? <Link href={n.link} className="text-navy">{n.title}</Link> : n.title}</p>
        {n.body && <p className="text-sm">{n.body}</p>}<p className="mt-1 text-xs text-slate-500">{timeAgo(n.createdAt, t)}</p></li>))}</ul>
      : <Empty title={t("notificationsPage.empty")} />}
  </div>);
}
