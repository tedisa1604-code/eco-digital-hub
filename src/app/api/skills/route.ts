import { asc, ilike } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok } from "@/lib/api";
export const GET = handler(async (req) => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").replace(/[%_]/g, "").slice(0, 50);
  return ok({ items: await db.select({ id: schema.skills.id, name: schema.skills.name }).from(schema.skills)
    .where(ilike(schema.skills.name, `%${q}%`)).orderBy(asc(schema.skills.name)).limit(20) });
});
