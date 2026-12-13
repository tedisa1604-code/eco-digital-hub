import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { slugify } from "@/lib/skills";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const input = await body(req, z.object({ name: z.string().trim().min(2).max(100).optional(), isActive: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(10000).optional() }));
  const [c] = await db.update(schema.categories).set({ ...input, ...(input.name ? { slug: slugify(input.name) } : {}) })
    .where(eq(schema.categories.id, Number((await params).id))).returning();
  if (!c) throw new HttpError(404, "Category not found");
  await audit(admin.id, "admin.category_updated", "category", String(c.id), input);
  return ok({ item: c });
});
