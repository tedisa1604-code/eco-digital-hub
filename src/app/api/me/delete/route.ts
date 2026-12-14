import { z } from "zod";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db, schema } from "@/db";
import { handler, body, limit, ok, requireUser, HttpError } from "@/lib/api";
import { verifyPassword, SESSION_COOKIE } from "@/lib/auth";

import { audit } from "@/lib/audit";
import { deleteAccount } from "@/lib/privacy";

/** Permanently closes the signed-in account after the password is confirmed. */
export const POST = handler(async (req) => {
  const user = await requireUser();
  await limit(`delete:${user.id}`, 5, 3600);
  const { password, confirm } = await body(req, z.object({ password: z.string().min(1).max(200), confirm: z.literal(true) }));
  const [u] = await db.select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, user.id));
  if (!u || !(await verifyPassword(password, u.hash))) throw new HttpError(400, "Current password is incorrect");
  await deleteAccount(user.id);
  await audit(user.id, "privacy.account_deleted", "user", user.id);
  (await cookies()).delete(SESSION_COOKIE);
  return ok({ deleted: true });
});
