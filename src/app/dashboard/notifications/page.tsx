import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Empty, timeAgo } from "@/components/ui";
import { EmailPrefs, MarkAllRead } from "@/components/dash/profile-forms";
import { getT } from "@/i18n/server";
import { PushPrefs } from "@/components/app/pwa";
import { NotificationList } from "@/components/dash/notification-list";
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
    <div className="mt-6" />
    {items.length ? <NotificationList items={items.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, readAt: n.readAt ? n.readAt.toISOString() : null, ago: timeAgo(n.createdAt, t) }))} />
      : <Empty title={t("notificationsPage.empty")} />}
  </div>);
}
