import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok } from "@/lib/api";
export const GET = handler(async () => ok({ items: await db.select({ id: schema.categories.id, name: schema.categories.name, slug: schema.categories.slug })
  .from(schema.categories).where(eq(schema.categories.isActive, true)).orderBy(asc(schema.categories.sortOrder)) }));
