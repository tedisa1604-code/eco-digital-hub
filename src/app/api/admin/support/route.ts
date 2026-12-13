import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";
export const GET = handler(async () => {
  await requireUser({ roles: ["admin"] });
  const t = schema.supportTickets;
  return ok({ items: await db.select({ t, email: schema.users.email, name: schema.users.fullName }).from(t)
    .innerJoin(schema.users, eq(schema.users.id, t.userId)).orderBy(desc(t.createdAt)).limit(200) });
});
