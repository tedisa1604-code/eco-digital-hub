import "server-only";
import { inArray } from "drizzle-orm";
import { schema, type DB } from "@/db";

export const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9+#.]+/g, "-").replace(/(^-|-$)/g, "");

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0] | DB;

/** Resolve skill names to ids, creating new skills as needed (de-duplicated by slug). */
export async function resolveSkillIds(tx: Tx, names: string[]) {
  const uniq = new Map<string, string>();
  for (const n of names) { const s = slugify(n); if (s) uniq.set(s, n.trim()); }
  if (!uniq.size) return [];
  await tx.insert(schema.skills).values([...uniq].map(([slug, name]) => ({ slug, name }))).onConflictDoNothing();
  const rows = await tx.select({ id: schema.skills.id }).from(schema.skills).where(inArray(schema.skills.slug, [...uniq.keys()]));
  return rows.map((r) => r.id);
}
