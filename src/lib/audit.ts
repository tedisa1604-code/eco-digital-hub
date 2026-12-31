import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { clientIp } from "./auth";
import { sendEmail, appUrl, unsubscribeUrl } from "./email";
import { tFor, type Vars } from "@/i18n/translate";
import { pushToUser } from "@/lib/push";
import { DEFAULT_LOCALE } from "@/i18n/config";
import { formatDate } from "@/i18n/dates";

export async function audit(actorId: string | null, action: string, entityType?: string, entityId?: string, meta?: unknown) {
  await db.insert(schema.auditLogs).values({ actorId, action, entityType, entityId, meta: meta ?? null, ip: await clientIp() });
}

/** A translatable piece of text: [key, vars]. Var values written as "$t:some.key" are translated too (e.g. status labels);
 *  "$d:2026-12-21" is shown as a date in the recipient's calendar; "$list:key.a,key.b" becomes one translated line per key. */
export type Msg = [string, Vars?];
export type NotifyContent = { title: Msg; body?: Msg; raw?: string | null; /** Email button text; "Open" when left out. */ cta?: Msg };

/**
 * In-app notification (and email when SMTP is configured), written in the *recipient's* preferred language.
 * `raw` is user-written text (a reason, a message excerpt) that is kept exactly as typed.
 */
export async function notify(userId: string, type: string, content: NotifyContent, link?: string, email = true) {
  const [u] = await db.select({ email: schema.users.email, lang: schema.users.preferredLanguage, verified: schema.users.emailVerifiedAt,
    wants: schema.users.emailNotifications, suppressed: schema.users.emailSuppressedAt, deleted: schema.users.deletedAt }).from(schema.users).where(eq(schema.users.id, userId));
  if (!u) return;
  const locale = u.lang ?? DEFAULT_LOCALE;
  const t = tFor(locale);
  const render = ([key, vars]: Msg) => t(key, vars && Object.fromEntries(Object.entries(vars).map(([k, v]) =>
    [k, typeof v === "string" && v.startsWith("$t:") ? t(v.slice(3)) : typeof v === "string" && v.startsWith("$d:") ? formatDate(v.slice(3), locale)
      : typeof v === "string" && v.startsWith("$list:") ? v.slice(6).split(",").map((x) => `• ${t(x)}`).join("\n") : v])));
  const title = render(content.title);
  const body = [content.body ? render(content.body) : null, content.raw?.trim() || null].filter(Boolean).join("\n") || null;
  await db.insert(schema.notifications).values({ userId, type, title, body, link });
  // Phone notification on every device the person turned it on for (never blocks the action that caused it).
  if (!u.deleted) pushToUser(userId, { title, body, url: link ?? "/dashboard/notifications", tag: type }).catch((e) => console.error("[notify] push failed", e));
  // Activity emails go only to confirmed addresses whose owner wants them and that haven't bounced or complained.
  if (email && u.verified && u.wants && !u.suppressed && !u.deleted)
    await sendEmail(u.email, title, body ?? title, link ? { label: content.cta ? render(content.cta) : t("notif.openCta"), url: appUrl(link) } : undefined,
      { unsubscribe: { url: unsubscribeUrl(userId), text: t("email.unsubscribe") } })
      .catch((e) => console.error("[notify] email failed", e));
}

/** Tells every administrator (in-app and push; no email). */
export async function notifyAdmins(type: string, content: NotifyContent, link?: string) {
  const admins = await db.select({ id: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, "admin"));
  for (const a of admins) await notify(a.id, type, content, link, false);
}
