import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
export const activeCategories = () => db.select({ id: schema.categories.id, name: schema.categories.name })
  .from(schema.categories).where(eq(schema.categories.isActive, true)).orderBy(asc(schema.categories.sortOrder));
