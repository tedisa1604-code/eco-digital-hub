import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, limit, requireUser, HttpError } from "@/lib/api";
import { changePasswordSchema } from "@/lib/validators";
import { createSession, destroyAllSessions, hashPassword, verifyPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const POST = handler(async (req) => {
  const user = await requireUser();
  await limit(`chpw:${user.id}`, 5, 900);
  const { currentPassword, newPassword } = await body(req, changePasswordSchema);
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, user.id));
  if (!(await verifyPassword(currentPassword, u.passwordHash))) throw new HttpError(400, "Current password is incorrect");
  await db.update(schema.users).set({ passwordHash: await hashPassword(newPassword) }).where(eq(schema.users.id, user.id));
  await destroyAllSessions(user.id);
  await createSession(user.id);
  await audit(user.id, "auth.password_changed", "user", user.id);
  return ok({ ok: true });
});
