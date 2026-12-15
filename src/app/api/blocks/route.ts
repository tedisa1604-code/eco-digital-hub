import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";

const Input = z.object({ userId: z.string().uuid() });

/** Block a member: neither of you can message the other. Staff accounts can't be blocked (so support can always reach you). */
export const POST = handler(async (req) => {
  const user = await requireUser();
  await limit(`block:${user.id}`, 50, 86400);
  const { userId } = await body(req, Input);
  if (userId === user.id) throw new HttpError(422, "You can't block yourself");
  const roles = await db.select({ role: schema.userRoles.role }).from(schema.userRoles).where(eq(schema.userRoles.userId, userId));
  if (!roles.length) throw new HttpError(404, "Not found");
  if (roles.some((r) => r.role === "admin" || r.role === "moderator")) throw new HttpError(409, "Eco Digital Hub staff can't be blocked");
  await db.insert(schema.userBlocks).values({ blockerId: user.id, blockedId: userId }).onConflictDoNothing();
  await audit(user.id, "user.block", "user", userId);
  return ok({ blocked: true });
});

export const DELETE = handler(async (req) => {
  const user = await requireUser();
  const { userId } = await body(req, Input);
  await db.delete(schema.userBlocks).where(and(eq(schema.userBlocks.blockerId, user.id), eq(schema.userBlocks.blockedId, userId)));
  await audit(user.id, "user.unblock", "user", userId);
  return ok({ blocked: false });
});
