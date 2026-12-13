import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";
export const GET = handler(async () => {
  await requireUser({ roles: ["admin"] });
  const a = schema.auditLogs;
  return ok({ items: await db.select({ id: a.id, action: a.action, entityType: a.entityType, entityId: a.entityId, ip: a.ip,
    createdAt: a.createdAt, meta: a.meta, actor: schema.users.email }).from(a).leftJoin(schema.users, eq(schema.users.id, a.actorId))
    .orderBy(desc(a.createdAt)).limit(200) });
});
