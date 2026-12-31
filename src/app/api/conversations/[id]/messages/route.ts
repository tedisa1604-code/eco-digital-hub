import { and, asc, desc, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, limit, HttpError, readForm } from "@/lib/api";
import { loadConversation } from "@/lib/messaging";
import { saveUpload } from "@/lib/storage";
import { blockedBetween } from "@/lib/safety";
import { PHONE_BLOCKED, completesPhone, containsPhone, phoneInFileName } from "@/lib/phone-guard";

type Ctx = { params: Promise<{ id: string }> };
const m = schema.messages;

/** Messages, optionally only those after a timestamp (used for live polling). Marks the other party's messages read. */
export const GET = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const c = await loadConversation((await params).id, user.id);
  const after = new URL(req.url).searchParams.get("after");
  const afterDate = after && !Number.isNaN(Date.parse(after)) ? new Date(after) : null;
  const rows = await db.select({ id: m.id, senderId: m.senderId, body: m.body, attachmentName: m.attachmentName, attachmentMime: m.attachmentMime,
    hasAttachment: m.attachmentKey, readAt: m.readAt, createdAt: m.createdAt })
    .from(m).where(and(eq(m.conversationId, c.id),
      // Postgres keeps microseconds, JS only milliseconds: compare at ms precision so polling doesn't resend the last message.
      afterDate ? sql`date_trunc('milliseconds', ${m.createdAt}) > ${afterDate.toISOString()}::timestamptz` : undefined)).orderBy(asc(m.createdAt)).limit(500);
  await db.update(m).set({ readAt: new Date() }).where(and(eq(m.conversationId, c.id), ne(m.senderId, user.id), isNull(m.readAt)));
  // Also tell the client which of *my* messages the other side has read, so read ticks update live.
  const readMine = await db.select({ id: m.id, readAt: m.readAt }).from(m)
    .where(and(eq(m.conversationId, c.id), eq(m.senderId, user.id)));
  return ok({ items: rows.map((r) => ({ ...r, hasAttachment: !!r.hasAttachment })), read: readMine.filter((r) => r.readAt).map((r) => r.id) });
});

export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const c = await loadConversation((await params).id, user.id);
  await limit(`msg:${user.id}`, 120, 3600);
  if (await blockedBetween(c.clientId, c.freelancerId)) throw new HttpError(403, "Messages are turned off between you and this member");
  const form = await readForm(req);
  const text = String(form.get("body") ?? "").trim();
  const file = form.get("file");
  const hasFile = file instanceof File && file.size > 0;
  if (!text && !hasFile) throw new HttpError(422, "Write a message or attach a file");
  if (text.length > 5000) throw new HttpError(422, "Messages can be up to 5000 characters");
  if (containsPhone(text) || (hasFile && phoneInFileName((file as File).name))) throw new HttpError(422, PHONE_BLOCKED);
  // A number can also be sent in pieces, so look at it together with what this person just wrote.
  const recent = await db.select({ body: m.body }).from(m)
    .where(and(eq(m.conversationId, c.id), eq(m.senderId, user.id), gt(m.createdAt, new Date(Date.now() - 15 * 60_000)))).orderBy(desc(m.createdAt)).limit(10);
  if (completesPhone(recent.map((r) => r.body).reverse(), text)) throw new HttpError(422, PHONE_BLOCKED);
  const stored = hasFile ? await saveUpload(file as File, `messages/${c.id}`) : null;
  const [msg] = await db.insert(m).values({ conversationId: c.id, senderId: user.id, body: text,
    attachmentKey: stored?.storageKey, attachmentName: stored?.fileName, attachmentMime: stored?.mimeType }).returning();
  await db.update(schema.conversations).set({ lastMessageAt: msg.createdAt }).where(eq(schema.conversations.id, c.id));
  // No per-message notification: the Messages menu shows the unread count instead of flooding notifications.
  return ok({ message: { id: msg.id, senderId: msg.senderId, body: msg.body, attachmentName: msg.attachmentName, attachmentMime: msg.attachmentMime,
    hasAttachment: !!stored, readAt: null, createdAt: msg.createdAt } }, 201);
});
