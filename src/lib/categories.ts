import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { catName } from "@/i18n/categories";
import { getLocale } from "@/i18n/server";
/** Active categories, named in the visitor's language. */
export const activeCategories = async () => {
  const [rows, locale] = await Promise.all([db.select({ id: schema.categories.id, name: schema.categories.name })
    .from(schema.categories).where(eq(schema.categories.isActive, true)).orderBy(asc(schema.categories.sortOrder)), getLocale()]);
  return rows.map((r) => ({ ...r, name: catName(r.name, locale) }));
};
