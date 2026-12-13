import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";
export const GET = handler(async () => {
  await requireUser({ roles: ["admin"] });
  return ok({ items: await db.select().from(schema.contracts).orderBy(desc(schema.contracts.updatedAt)).limit(200) });
});
