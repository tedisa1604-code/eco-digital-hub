import { timingSafeEqual } from "node:crypto";
import { readJson } from "@/lib/api";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";

/**
 * Brevo delivery events. Configure in Brevo → Transactional → Settings → Webhook with the URL
 * https://<site>/api/webhooks/brevo?key=<BREVO_WEBHOOK_KEY> and the events below. When an address hard-bounces,
 * is invalid, is blocked, marks us as spam or unsubscribes, activity emails to it stop.
 */
const STOP = new Set(["hard_bounce", "hardBounce", "invalid_email", "invalid", "blocked", "spam", "complaint", "unsubscribed", "unsubscribe"]);

export async function POST(req: Request) {
  const want = process.env.BREVO_WEBHOOK_KEY ?? "", got = new URL(req.url).searchParams.get("key") ?? "";
  if (want.length < 16 || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) return new Response("Unauthorized", { status: 401 });
  const payload = await readJson(req).catch(() => null) as unknown;
  const events = (Array.isArray(payload) ? payload : [payload]) as { event?: string; email?: string }[];
  let stopped = 0;
  for (const e of events) {
    if (!e?.email || !e.event || !STOP.has(e.event)) continue;
    const rows = await db.update(schema.users).set({ emailSuppressedAt: new Date(), emailSuppressedReason: e.event.slice(0, 40) })
      .where(eq(sql`lower(${schema.users.email})`, e.email.trim().toLowerCase())).returning({ id: schema.users.id });
    for (const r of rows) { await audit(null, "email.suppressed", "user", r.id, { reason: e.event }); stopped++; }
  }
  return Response.json({ ok: true, stopped });
}
