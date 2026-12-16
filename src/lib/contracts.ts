import "server-only";
import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { HttpError } from "./api";
import type { SessionUser } from "./auth";
import { reviewIsVisible, REVIEW_BLIND_DAYS } from "./reputation";

export type Contract = typeof schema.contracts.$inferSelect;

/** Loads a contract the user may see (participant or admin). 404 otherwise, so existence isn't leaked. */
export async function loadContract(id: string, user: Pick<SessionUser, "id" | "roles">) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Contract not found");
  const [c] = await db.select().from(schema.contracts).where(eq(schema.contracts.id, id));
  if (!c) throw new HttpError(404, "Contract not found");
  const role = c.clientId === user.id ? "client" : c.freelancerId === user.id ? "freelancer" : user.roles.includes("admin") ? "admin" : null;
  if (!role) throw new HttpError(404, "Contract not found");
  return { c, role: role as "client" | "freelancer" | "admin" };
}

export function assertStatus(c: Contract, allowed: Contract["status"][], action: string) {
  if (!allowed.includes(c.status)) throw new HttpError(409, `You can't ${action} while the contract is ${c.status.replace(/_/g, " ")}`, undefined,
    ["errorsDyn.contractStatus", { action: `$t:errorsDyn.action_${action.replace(/ /g, "_")}`, status: `$t:labels.contractStatus.${c.status}` }]);
}

export async function contractDetail(id: string, user: Pick<SessionUser, "id" | "roles">) {
  const { c, role } = await loadContract(id, user);
  const [client] = await db.select({ id: schema.users.id, fullName: schema.users.fullName, avatarUrl: schema.users.avatarUrl, country: schema.users.country })
    .from(schema.users).where(eq(schema.users.id, c.clientId));
  const [freelancer] = await db.select({ id: schema.users.id, fullName: schema.users.fullName, avatarUrl: schema.users.avatarUrl, country: schema.users.country })
    .from(schema.users).where(eq(schema.users.id, c.freelancerId));
  const [milestones, submissions, reviews, disputes, conversation] = await Promise.all([
    db.select().from(schema.milestones).where(eq(schema.milestones.contractId, c.id)).orderBy(asc(schema.milestones.sortOrder)),
    db.select({ id: schema.workSubmissions.id, milestoneId: schema.workSubmissions.milestoneId, message: schema.workSubmissions.message,
      hours: schema.workSubmissions.hours, fileName: schema.workSubmissions.fileName, hasFile: schema.workSubmissions.storageKey,
      status: schema.workSubmissions.status, clientFeedback: schema.workSubmissions.clientFeedback, createdAt: schema.workSubmissions.createdAt })
      .from(schema.workSubmissions).where(eq(schema.workSubmissions.contractId, c.id)).orderBy(desc(schema.workSubmissions.createdAt)),
    db.select().from(schema.reviews).where(eq(schema.reviews.contractId, c.id)),
    db.select().from(schema.disputes).where(eq(schema.disputes.contractId, c.id)).orderBy(desc(schema.disputes.createdAt)),
    db.select({ id: schema.conversations.id }).from(schema.conversations)
      .where(and(eq(schema.conversations.clientId, c.clientId), eq(schema.conversations.freelancerId, c.freelancerId))).limit(1),
  ]);
  return {
    contract: c, role, client, freelancer, milestones, disputes,
    submissions: submissions.map((s) => ({ ...s, hasFile: !!s.hasFile })),
    // Blind reviews: the other side's review is sealed until you have reviewed too, or 14 days after the contract ended.
    // Private feedback is only for administrators (and the person who wrote it).
    reviews: reviews.filter((r) => role === "admin" || r.reviewerId === user.id || reviewIsVisible(r, reviews, c.completedAt))
      .map((r) => role === "admin" || r.reviewerId === user.id ? r : { ...r, privateScore: null, privateNote: null }),
    otherReviewed: reviews.some((r) => r.reviewerId !== user.id),
    sealedUntil: c.completedAt ? new Date(c.completedAt.getTime() + REVIEW_BLIND_DAYS * 86_400_000) : null,
    conversationId: conversation[0]?.id ?? null,
  };
}

export async function myContracts(userId: string, statuses?: Contract["status"][]) {
  const k = schema.contracts;
  const rows = await db.select({ c: k, clientName: schema.users.fullName }).from(k)
    .innerJoin(schema.users, eq(schema.users.id, k.clientId))
    .where(or(eq(k.clientId, userId), eq(k.freelancerId, userId))).orderBy(desc(k.updatedAt));
  const fls = await db.select({ id: schema.users.id, fullName: schema.users.fullName }).from(schema.users)
    .innerJoin(k, eq(k.freelancerId, schema.users.id)).where(eq(k.clientId, userId));
  const flName = new Map(fls.map((f) => [f.id, f.fullName]));
  return rows.filter((r) => !statuses || statuses.includes(r.c.status))
    .map((r) => ({ ...r.c, clientName: r.clientName, freelancerName: flName.get(r.c.freelancerId) ?? null }));
}

/** Get or create the conversation for a client/freelancer pair about a job (or a general one when jobId is null). */
export async function ensureConversation(clientId: string, freelancerId: string, jobId: string | null) {
  const match = and(eq(schema.conversations.clientId, clientId), eq(schema.conversations.freelancerId, freelancerId),
    jobId ? eq(schema.conversations.jobId, jobId) : isNull(schema.conversations.jobId));
  const [existing] = await db.select().from(schema.conversations).where(match);
  if (existing) return existing;
  const [created] = await db.insert(schema.conversations).values({ clientId, freelancerId, jobId }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(schema.conversations).where(match))[0];
}
