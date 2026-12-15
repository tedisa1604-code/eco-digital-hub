import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";
import { loadConversation } from "@/lib/messaging";
import { REPORT_REASONS, REPORT_TARGETS } from "@/lib/safety";

const Input = z.object({
  targetType: z.enum(REPORT_TARGETS), targetId: z.string().uuid(),
  reason: z.enum(REPORT_REASONS), details: z.string().trim().max(2000).optional(),
});

/** Report a user, job or message. Reporters can only report what they can see; one open report per thing per person. */
export const POST = handler(async (req) => {
  const user = await requireUser();
  await limit(`report:${user.id}`, 20, 86400);
  const r = await body(req, Input);
  let subject: string | null = null;
  if (r.targetType === "user") {
    const [u] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.id, r.targetId));
    if (!u) throw new HttpError(404, "Not found"); subject = u.id;
  } else if (r.targetType === "job") {
    const [j] = await db.select({ clientId: schema.jobs.clientId, status: schema.jobs.status }).from(schema.jobs).where(eq(schema.jobs.id, r.targetId));
    if (!j || j.status === "draft") throw new HttpError(404, "Not found"); subject = j.clientId;
  } else {
    const [m] = await db.select({ senderId: schema.messages.senderId, conversationId: schema.messages.conversationId }).from(schema.messages).where(eq(schema.messages.id, r.targetId));
    if (!m) throw new HttpError(404, "Not found");
    await loadConversation(m.conversationId, user.id); // only someone in the conversation can report its messages
    subject = m.senderId;
  }
  if (subject === user.id) throw new HttpError(422, "You can't report yourself");
  const [row] = await db.insert(schema.reports).values({ reporterId: user.id, targetType: r.targetType, targetId: r.targetId, subjectUserId: subject, reason: r.reason, details: r.details || null })
    .onConflictDoNothing().returning({ id: schema.reports.id });
  if (!row) return ok({ ok: true, duplicate: true }); // already reported and still open
  await audit(user.id, "report.create", r.targetType, r.targetId, { reason: r.reason });
  const staff = await db.select({ id: schema.userRoles.userId, role: schema.userRoles.role }).from(schema.userRoles);
  const ids = [...new Set(staff.filter((s) => s.role === "admin" || s.role === "moderator").map((s) => s.id))];
  await Promise.all(ids.map((id) => notify(id, "report.new", { title: ["notif.reportNewTitle"], body: ["notif.reportNewBody", { type: r.targetType, reason: r.reason }] }, "/admin/moderation", false)));
  return ok({ ok: true }, 201);
});
