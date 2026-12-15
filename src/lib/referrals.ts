import "server-only";
import { randomInt } from "node:crypto";
import { and, count, desc, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I, easy to read aloud

/** The member's invite code, created the first time it is needed. */
export async function referralCode(userId: string) {
  const [u] = await db.select({ code: schema.users.referralCode }).from(schema.users).where(eq(schema.users.id, userId));
  if (u?.code) return u.code;
  for (let i = 0; i < 5; i++) {
    const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    const done = await db.update(schema.users).set({ referralCode: code })
      .where(and(eq(schema.users.id, userId), isNull(schema.users.referralCode))).returning({ code: schema.users.referralCode })
      .catch(() => []); // unique clash: try another
    if (done.length) return done[0].code!;
    const [again] = await db.select({ code: schema.users.referralCode }).from(schema.users).where(eq(schema.users.id, userId));
    if (again?.code) return again.code;
  }
  throw new Error("Could not create an invite code");
}

/** "Abebe K." — enough to recognise a friend without showing full names to others. */
export const shortName = (full: string) => { const [f, l] = full.trim().split(/\s+/); return l ? `${f} ${l[0]}.` : f; };

export async function referralStats(userId: string) {
  const u = schema.users;
  const invited = await db.select({ name: u.fullName, role: u.primaryRole, at: u.createdAt, verified: u.emailVerifiedAt })
    .from(u).where(and(eq(u.referredBy, userId), isNull(u.deletedAt))).orderBy(desc(u.createdAt)).limit(50);
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
  const ref = sql<string>`${u.referredBy}`;
  const board = await db.select({ id: ref, n: count() }).from(u)
    .where(and(isNotNull(u.referredBy), isNotNull(u.emailVerifiedAt), isNull(u.deletedAt), gte(u.createdAt, monthStart)))
    .groupBy(u.referredBy).orderBy(desc(count())).limit(10);
  const names = board.length ? await db.select({ id: u.id, name: u.fullName }).from(u).where(sql`${u.id} in ${board.map((b) => b.id)}`) : [];
  const byId = new Map(names.map((n) => [n.id, n.name]));
  return {
    invited: invited.map((i) => ({ name: shortName(i.name), role: i.role, at: i.at, verified: !!i.verified })),
    joined: invited.length,
    confirmed: invited.filter((i) => i.verified).length,
    leaderboard: board.map((b, i) => ({ rank: i + 1, name: shortName(byId.get(b.id) ?? "—"), n: b.n, me: b.id === userId })),
  };
}
