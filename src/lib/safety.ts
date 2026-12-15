import "server-only";
import { and, eq, or } from "drizzle-orm";
import { db, schema } from "@/db";

export const REPORT_REASONS = ["spam", "scam", "harassment", "inappropriate", "fake", "off_platform_payment", "other"] as const;
export const REPORT_TARGETS = ["user", "job", "message"] as const;

/** True when either person has blocked the other. */
export async function blockedBetween(a: string, b: string) {
  const ub = schema.userBlocks;
  const [row] = await db.select({ x: ub.blockerId }).from(ub)
    .where(or(and(eq(ub.blockerId, a), eq(ub.blockedId, b)), and(eq(ub.blockerId, b), eq(ub.blockedId, a)))).limit(1);
  return !!row;
}

export async function iBlocked(me: string, other: string) {
  const [row] = await db.select({ x: schema.userBlocks.blockerId }).from(schema.userBlocks)
    .where(and(eq(schema.userBlocks.blockerId, me), eq(schema.userBlocks.blockedId, other)));
  return !!row;
}
