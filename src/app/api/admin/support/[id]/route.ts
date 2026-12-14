import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { ticketReplySchema } from "@/lib/validators";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const { status, reply } = await body(req, ticketReplySchema);
  const [t] = await db.update(schema.supportTickets).set({ status, ...(reply ? { adminReply: reply, repliedBy: admin.id } : {}) })
    .where(eq(schema.supportTickets.id, (await params).id)).returning();
  if (!t) throw new HttpError(404, "Ticket not found");
  await audit(admin.id, "admin.ticket_updated", "support_ticket", t.id, { status });
  if (reply) await notify(t.userId, "support.reply", { title: ["notif.supportReplyTitle", { subject: t.subject }], raw: reply.slice(0, 300) }, "/dashboard/support");
  return ok({ status });
});
