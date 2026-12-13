import { z } from "zod";
import { asc, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { slugify } from "@/lib/skills";
import { audit } from "@/lib/audit";

export const GET = handler(async () => {
  await requireUser({ roles: ["admin"] });
  const items = await db.select({ id: schema.categories.id, name: schema.categories.name, slug: schema.categories.slug,
    isActive: schema.categories.isActive, sortOrder: schema.categories.sortOrder,
    jobs: sql<number>`(select count(*)::int from jobs j where j.category_id = "categories"."id")` })
    .from(schema.categories).orderBy(asc(schema.categories.sortOrder));
  return ok({ items });
});
export const POST = handler(async (req) => {
  const admin = await requireUser({ roles: ["admin"] });
  const { name, description } = await body(req, z.object({ name: z.string().trim().min(2).max(100), description: z.string().trim().max(500).optional() }));
  const [c] = await db.insert(schema.categories).values({ name, slug: slugify(name), description, sortOrder: 100 }).onConflictDoNothing().returning();
  if (!c) throw new HttpError(409, "A category with this name already exists");
  await audit(admin.id, "admin.category_created", "category", String(c.id));
  return ok({ item: c }, 201);
});
