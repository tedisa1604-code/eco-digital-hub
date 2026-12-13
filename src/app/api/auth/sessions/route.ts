import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";
import { destroyAllSessions, destroySession } from "@/lib/auth";

export const GET = handler(async () => {
  const user = await requireUser();
  const rows = await db.select({ id: schema.sessions.id, ip: schema.sessions.ip, userAgent: schema.sessions.userAgent,
    createdAt: schema.sessions.createdAt, expiresAt: schema.sessions.expiresAt })
    .from(schema.sessions).where(eq(schema.sessions.userId, user.id)).orderBy(desc(schema.sessions.createdAt));
  return ok({ sessions: rows });
});
/** Log out of every device. */
export const DELETE = handler(async () => {
  const user = await requireUser();
  await destroyAllSessions(user.id);
  await destroySession();
  return ok({ ok: true });
});
