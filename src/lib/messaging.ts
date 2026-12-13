import "server-only";
import { and, desc, eq, isNull, ne, or, sql, ilike } from "drizzle-orm";
import { db, schema } from "@/db";
import { HttpError } from "./api";

const cv = schema.conversations, m = schema.messages;

export async function loadConversation(id: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Conversation not found");
  const [c] = await db.select().from(cv).where(eq(cv.id, id));
  if (!c || (c.clientId !== userId && c.freelancerId !== userId)) throw new HttpError(404, "Conversation not found");
  return c;
}

/** Conversations for a user with the other party, job title, last message and unread count. Optional search. */
export async function listConversations(userId: string, q?: string) {
  const other = sql`case when ${cv.clientId} = ${userId} then ${cv.freelancerId} else ${cv.clientId} end`;
  const like = q ? `%${q.replace(/[%_]/g, "")}%` : null;
  const rows = await db.select({
    id: cv.id, jobId: cv.jobId, lastMessageAt: cv.lastMessageAt, createdAt: cv.createdAt,
    otherId: sql<string>`${other}`,
    otherName: sql<string>`(select u.full_name from users u where u.id = ${other})`,
    otherAvatar: sql<string | null>`(select u.avatar_url from users u where u.id = ${other})`,
    jobTitle: sql<string | null>`(select j.title from jobs j where j.id = "conversations"."job_id")`,
    lastBody: sql<string | null>`(select mm.body from messages mm where mm.conversation_id = "conversations"."id" order by mm.created_at desc limit 1)`,
    unread: sql<number>`(select count(*)::int from messages mm where mm.conversation_id = "conversations"."id" and mm.sender_id <> ${userId} and mm.read_at is null)`,
  }).from(cv).where(and(or(eq(cv.clientId, userId), eq(cv.freelancerId, userId)),
    like ? sql`(exists (select 1 from users u where u.id = ${other} and u.full_name ilike ${like})
      or exists (select 1 from jobs j where j.id = "conversations"."job_id" and j.title ilike ${like})
      or exists (select 1 from messages mm where mm.conversation_id = "conversations"."id" and mm.body ilike ${like}))` : undefined))
    .orderBy(sql`coalesce(${cv.lastMessageAt}, ${cv.createdAt}) desc`).limit(100);
  return rows;
}

export async function unreadTotal(userId: string) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(m).innerJoin(cv, eq(cv.id, m.conversationId))
    .where(and(or(eq(cv.clientId, userId), eq(cv.freelancerId, userId)), ne(m.senderId, userId), isNull(m.readAt)));
  return r.n;
}

export { ilike, desc };
