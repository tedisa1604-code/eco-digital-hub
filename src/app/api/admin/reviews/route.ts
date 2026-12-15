import { desc, eq, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";
export const GET = handler(async () => {
  await requireUser({ roles: ["admin", "moderator"] });
  return ok({ items: await db.select().from(schema.reviews).where(isNotNull(schema.reviews.reportedAt)).orderBy(desc(schema.reviews.reportedAt)) });
});
void eq;
