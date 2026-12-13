import "server-only";
import { db, schema } from "@/db";
import { clientIp } from "./auth";
import { sendEmail, appUrl } from "./email";
import { eq } from "drizzle-orm";

export async function audit(actorId: string | null, action: string, entityType?: string, entityId?: string, meta?: unknown) {
  await db.insert(schema.auditLogs).values({ actorId, action, entityType, entityId, meta: meta ?? null, ip: await clientIp() });
}

/** In-app notification, plus email when SMTP is configured. */
export async function notify(userId: string, type: string, title: string, body?: string, link?: string, email = true) {
  await db.insert(schema.notifications).values({ userId, type, title, body, link });
  if (email) {
    const [u] = await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.id, userId));
    if (u) await sendEmail(u.email, title, body ?? title, link ? { label: "Open Eco Digital Hub", url: appUrl(link) } : undefined)
      .catch((e) => console.error("[notify] email failed", e));
  }
}
