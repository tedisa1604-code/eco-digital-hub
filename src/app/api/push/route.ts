import { z } from "zod";
import { and, count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit } from "@/lib/api";
import { vapidKeys, pushToUser } from "@/lib/push";
import { tFor } from "@/i18n/translate";

/** GET: the public key browsers need to subscribe. */
export const GET = handler(async () => ok({ publicKey: (await vapidKeys()).publicKey }));

const Sub = z.object({
  endpoint: z.string().url().max(2000).refine((u) => u.startsWith("https://"), "https only"),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
});

/** POST: turn phone notifications on for this device (sends a short test notification). */
export const POST = handler(async (req) => {
  const user = await requireUser();
  await limit(`push:${user.id}`, 20, 3600);
  const sub = await body(req, Sub);
  const [{ n }] = await db.select({ n: count() }).from(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.userId, user.id));
  if (n >= 10) await db.delete(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.userId, user.id)); // keep it bounded
  const ua = req.headers.get("user-agent")?.slice(0, 300) ?? null;
  await db.insert(schema.pushSubscriptions).values({ userId: user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent: ua })
    .onConflictDoUpdate({ target: schema.pushSubscriptions.endpoint, set: { userId: user.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent: ua } });
  const t = tFor(user.preferredLanguage ?? "en");
  pushToUser(user.id, { title: t("push.welcomeTitle"), body: t("push.welcomeBody"), url: "/dashboard/notifications", tag: "welcome" })
    .catch((e) => console.error("[push] welcome failed", e));
  return ok({ on: true });
});

/** DELETE: turn phone notifications off for this device. */
export const DELETE = handler(async (req) => {
  const user = await requireUser();
  const { endpoint } = await body(req, z.object({ endpoint: z.string().max(2000) }));
  await db.delete(schema.pushSubscriptions).where(and(eq(schema.pushSubscriptions.userId, user.id), eq(schema.pushSubscriptions.endpoint, endpoint)));
  return ok({ on: false });
});
