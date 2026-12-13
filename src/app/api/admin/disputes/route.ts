import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";
export const GET = handler(async () => {
  await requireUser({ roles: ["admin"] });
  const d = schema.disputes;
  return ok({ items: await db.select({ d, contractTitle: schema.contracts.title, openedBy: schema.users.email }).from(d)
    .innerJoin(schema.contracts, eq(schema.contracts.id, d.contractId)).innerJoin(schema.users, eq(schema.users.id, d.openedBy)).orderBy(desc(d.createdAt)) });
});
