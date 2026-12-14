import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { clientIp } from "./auth";
import { sendEmail, appUrl } from "./email";
import { tFor, type Vars } from "@/i18n/translate";
import { DEFAULT_LOCALE } from "@/i18n/config";

export async function audit(actorId: string | null, action: string, entityType?: string, entityId?: string, meta?: unknown) {
  await db.insert(schema.auditLogs).values({ actorId, action, entityType, entityId, meta: meta ?? null, ip: await clientIp() });
}

/** A translatable piece of text: [key, vars]. Var values written as "$t:some.key" are translated too (e.g. status labels). */
export type Msg = [string, Vars?];
export type NotifyContent = { title: Msg; body?: Msg; raw?: string | null };

/**
 * In-app notification (and email when SMTP is configured), written in the *recipient's* preferred language.
 * `raw` is user-written text (a reason, a message excerpt) that is kept exactly as typed.
 */
export async function notify(userId: string, type: string, content: NotifyContent, link?: string, email = true) {
  const [u] = await db.select({ email: schema.users.email, lang: schema.users.preferredLanguage }).from(schema.users).where(eq(schema.users.id, userId));
  if (!u) return;
  const t = tFor(u.lang ?? DEFAULT_LOCALE);
  const render = ([key, vars]: Msg) => t(key, vars && Object.fromEntries(Object.entries(vars).map(([k, v]) =>
    [k, typeof v === "string" && v.startsWith("$t:") ? t(v.slice(3)) : v])));
  const title = render(content.title);
  const body = [content.body ? render(content.body) : null, content.raw?.trim() || null].filter(Boolean).join("\n") || null;
  await db.insert(schema.notifications).values({ userId, type, title, body, link });
  if (email) await sendEmail(u.email, title, body ?? title, link ? { label: t("notif.openCta"), url: appUrl(link) } : undefined)
    .catch((e) => console.error("[notify] email failed", e));
}
