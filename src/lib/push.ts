import webpush from "web-push";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";

/**
 * Web Push for phone notifications. The signing (VAPID) keys come from VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY when set;
 * otherwise a pair is generated once and kept in the database, so the feature works without anyone handling secrets.
 */
type Keys = { publicKey: string; privateKey: string };
let cached: Keys | null = null;

export async function vapidKeys(): Promise<Keys> {
  if (cached) return cached;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
    return (cached = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY });
  const [row] = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, "vapid"));
  if (row) return (cached = JSON.parse(row.value) as Keys);
  const fresh = webpush.generateVAPIDKeys();
  // If two servers race, the first insert wins and both read it back.
  await db.insert(schema.appSettings).values({ key: "vapid", value: JSON.stringify(fresh) }).onConflictDoNothing();
  const [saved] = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, "vapid"));
  return (cached = JSON.parse(saved.value) as Keys);
}

const subject = () => {
  const from = process.env.EMAIL_FROM?.match(/<([^>]+)>/)?.[1] ?? process.env.EMAIL_FROM ?? process.env.ADMIN_EMAIL;
  return from && from.includes("@") ? `mailto:${from.trim()}` : (process.env.APP_URL || "https://eco-digital-hub.onrender.com");
};

export type PushMessage = { title: string; body?: string | null; url?: string | null; tag?: string };

/** Send to every device the user has turned notifications on for. Devices the push service no longer knows are removed. */
export async function pushToUser(userId: string, msg: PushMessage) {
  const subs = await db.select().from(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.userId, userId));
  if (!subs.length) return 0;
  const keys = await vapidKeys();
  const payload = JSON.stringify({ title: msg.title.slice(0, 120), body: (msg.body ?? "").slice(0, 300), url: msg.url ?? "/dashboard/notifications", tag: msg.tag });
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
        { vapidDetails: { subject: subject(), publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 86400, urgency: "normal" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(s.id);
      else console.error("[push] send failed", code ?? (e as Error).message);
    }
  }));
  if (gone.length) await db.delete(schema.pushSubscriptions).where(inArray(schema.pushSubscriptions.id, gone));
  return sent;
}
