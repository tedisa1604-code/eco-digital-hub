import { ilike, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok } from "@/lib/api";
import { searchSkills } from "@/lib/skill-search";

/** Skill suggestions, best first. `category` (ids, comma-separated) puts that field's skills first; without `q` it returns starters. */
export const GET = handler(async (req) => {
  const p = new URL(req.url).searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 50);
  const ids = (p.get("category") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2 ** 31).slice(0, 10);
  const [cats, own] = await Promise.all([
    ids.length ? db.select({ id: schema.categories.id, name: schema.categories.name }).from(schema.categories).where(inArray(schema.categories.id, ids)) : [],
    q.length >= 2 ? db.select({ name: schema.skills.name }).from(schema.skills).where(ilike(schema.skills.name, `%${q.replace(/[%_\\]/g, "")}%`)).limit(200) : [],
  ]);
  const names = ids.flatMap((id) => cats.filter((c) => c.id === id).map((c) => c.name));
  return ok({ items: searchSkills(q, own.map((r) => r.name), names, q ? 20 : 40).map((name) => ({ name })) });
});
