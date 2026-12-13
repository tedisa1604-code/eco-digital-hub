import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, limit, HttpError } from "@/lib/api";
import { resetSchema } from "@/lib/validators";
import { clientIp, consumeAuthToken, destroyAllSessions, hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const POST = handler(async (req) => {
  await limit(`reset:${await clientIp()}`, 10, 3600);
  const { token, password } = await body(req, resetSchema);
  const userId = await consumeAuthToken(token, "password_reset");
  if (!userId) throw new HttpError(400, "This reset link is invalid or has expired");
  await db.update(schema.users).set({ passwordHash: await hashPassword(password) }).where(eq(schema.users.id, userId));
  await destroyAllSessions(userId);
  await audit(userId, "auth.password_reset", "user", userId);
  return ok({ ok: true });
});
