import { z } from "zod";
import { and, desc, eq, isNull, inArray, count } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, body, requireUser } from "@/lib/api";
const n = schema.notifications;
export const GET = handler(async () => {
  const user = await requireUser();
  const [items, [{ unread }]] = await Promise.all([
    db.select().from(n).where(eq(n.userId, user.id)).orderBy(desc(n.createdAt)).limit(50),
    db.select({ unread: count() }).from(n).where(and(eq(n.userId, user.id), isNull(n.readAt))),
  ]);
  return ok({ items, unread });
});
/** Mark some (ids) or all notifications read. */
export const POST = handler(async (req) => {
  const user = await requireUser();
  const { ids } = await body(req, z.object({ ids: z.array(z.string().uuid()).max(100).optional() }));
  await db.update(n).set({ readAt: new Date() })
    .where(and(eq(n.userId, user.id), isNull(n.readAt), ...(ids?.length ? [inArray(n.id, ids)] : [])));
  return ok({ ok: true });
});
