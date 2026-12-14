import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit } from "@/lib/api";
import { ticketSchema } from "@/lib/validators";
import { audit, notify } from "@/lib/audit";

export const GET = handler(async () => {
  const user = await requireUser();
  return ok({ items: await db.select().from(schema.supportTickets).where(eq(schema.supportTickets.userId, user.id)).orderBy(desc(schema.supportTickets.createdAt)) });
});
export const POST = handler(async (req) => {
  const user = await requireUser();
  await limit(`ticket:${user.id}`, 10, 86400);
  const input = await body(req, ticketSchema);
  const [t] = await db.insert(schema.supportTickets).values({ userId: user.id, ...input }).returning();
  await audit(user.id, "support.ticket_opened", "support_ticket", t.id);
  const admins = await db.select({ id: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, "admin"));
  for (const a of admins) await notify(a.id, "support.new", { title: ["notif.supportNewTitle", { subject: input.subject }], raw: input.body.slice(0, 200) }, "/admin/support", false);
  return ok({ ticket: { id: t.id } }, 201);
});
