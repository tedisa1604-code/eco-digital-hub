import { and, desc, eq, gt } from "drizzle-orm";
import { db, schema } from "@/db";
import { blockedBetween } from "@/lib/safety";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { startConversationSchema } from "@/lib/validators";
import { ensureConversation } from "@/lib/contracts";
import { listConversations } from "@/lib/messaging";
import { notify } from "@/lib/audit";
import { PHONE_BLOCKED, completesPhone, containsPhone } from "@/lib/phone-guard";

export const GET = handler(async (req) => {
  const user = await requireUser();
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 100) || undefined;
  return ok({ items: await listConversations(user.id, q) });
});

/** Clients start conversations with freelancers (freelancers reply in existing ones, which prevents cold spam). */
export const POST = handler(async (req) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  await limit(`convstart:${user.id}`, 40, 86400);
  const input = await body(req, startConversationSchema);
  if (containsPhone(input.body)) throw new HttpError(422, PHONE_BLOCKED);
  const [fl] = await db.select().from(schema.userRoles).where(and(eq(schema.userRoles.userId, input.freelancerId), eq(schema.userRoles.role, "freelancer")));
  if (!fl) throw new HttpError(404, "Freelancer not found");
  if (await blockedBetween(user.id, input.freelancerId)) throw new HttpError(403, "Messages are turned off between you and this member");
  if (input.jobId) {
    const [j] = await db.select({ id: schema.jobs.id }).from(schema.jobs).where(and(eq(schema.jobs.id, input.jobId), eq(schema.jobs.clientId, user.id)));
    if (!j) throw new HttpError(404, "Job not found");
  }
  const conv = await ensureConversation(user.id, input.freelancerId, input.jobId ?? null);
  const m = schema.messages;
  const recent = await db.select({ body: m.body }).from(m)
    .where(and(eq(m.conversationId, conv.id), eq(m.senderId, user.id), gt(m.createdAt, new Date(Date.now() - 15 * 60_000)))).orderBy(desc(m.createdAt)).limit(10);
  if (completesPhone(recent.map((r) => r.body).reverse(), input.body)) throw new HttpError(422, PHONE_BLOCKED);
  await db.insert(schema.messages).values({ conversationId: conv.id, senderId: user.id, body: input.body });
  await db.update(schema.conversations).set({ lastMessageAt: new Date() }).where(eq(schema.conversations.id, conv.id));
  await notify(input.freelancerId, "message.new", { title: ["notif.messageNewTitle", { name: user.fullName }], raw: input.body.slice(0, 200) }, `/dashboard/messages/${conv.id}`);
  return ok({ conversation: { id: conv.id } }, 201);
});
