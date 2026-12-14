import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, limit } from "@/lib/api";
import { clientIp, getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/i18n/server";
import { audit, notify } from "@/lib/audit";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  subject: z.string().trim().min(3).max(200),
  body: z.string().trim().min(10).max(5000),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});

/** Public contact form. Visitors don't need an account. Rate-limited per IP; admins are notified in-app. */
export const POST = handler(async (req) => {
  const ip = await clientIp();
  await limit(`contact:${ip}`, 5, 3600);
  const input = await body(req, contactSchema);
  const [user, language] = await Promise.all([getCurrentUser(), getLocale()]);
  const [m] = await db.insert(schema.contactMessages).values({ userId: user?.id ?? null, name: input.name, email: input.email, subject: input.subject, body: input.body, language, ip }).returning();
  await audit(user?.id ?? null, "contact.message", "contact_message", m.id);
  const admins = await db.select({ id: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, "admin"));
  for (const a of admins) await notify(a.id, "contact.new", { title: ["notif.contactNewTitle", { subject: input.subject }], raw: `${input.name} <${input.email}>\n${input.body.slice(0, 200)}` }, "/admin/support", false);
  return ok({ ok: true }, 201);
});
