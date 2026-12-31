import "server-only";
import { inArray, or, sql } from "drizzle-orm";
import { schema, type DB } from "@/db";
import { slugify } from "./slug";

export { slugify };

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0] | DB;

/** Resolve skill names to ids, creating new skills as needed (de-duplicated by slug). */
export async function resolveSkillIds(tx: Tx, names: string[]) {
  const uniq = new Map<string, string>();
  for (const n of names) { const s = slugify(n); if (s) uniq.set(s, n.trim()); }
  if (!uniq.size) return [];
  await tx.insert(schema.skills).values([...uniq].map(([slug, name]) => ({ slug, name }))).onConflictDoNothing();
  // Also match by name: an older row can have the same name under a different slug, and must not be dropped.
  const low = [...uniq.values()].map((n) => n.toLowerCase());
  const rows = await tx.select({ id: schema.skills.id, slug: schema.skills.slug, name: schema.skills.name }).from(schema.skills)
    .where(or(inArray(schema.skills.slug, [...uniq.keys()]), inArray(sql`lower(${schema.skills.name})`, low)));
  const ids = [...uniq].map(([slug, name]) => (rows.find((r) => r.slug === slug) ?? rows.find((r) => r.name.toLowerCase() === name.toLowerCase()))?.id);
  return [...new Set(ids.filter((id) => id != null))];
}
