import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
export const metadata = { title: "Categories" };
export const dynamic = "force-dynamic";
export default async function Categories() {
  const c = schema.categories;
  const rows = await db.select({ id: c.id, name: c.name, description: c.description,
    jobs: sql<number>`(select count(*)::int from jobs j where j.category_id = "categories"."id" and j.status='open' and not j.removed_by_admin)`,
    talent: sql<number>`(select count(*)::int from freelancer_categories fc where fc.category_id = "categories"."id")` })
    .from(c).where(eq(c.isActive, true)).orderBy(asc(c.sortOrder));
  return (
    <div className="container-page py-10">
      <h1 className="text-3xl">Categories</h1>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <li key={r.id} className="card p-5">
            <h2 className="text-lg">{r.name}</h2>
            {r.description && <p className="mt-1 text-sm">{r.description}</p>}
            <div className="mt-3 flex gap-4 text-sm">
              <Link href={`/jobs?category=${r.id}`} className="text-brand">{r.jobs} open jobs</Link>
              <Link href={`/freelancers?category=${r.id}`} className="text-brand">{r.talent} freelancers</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
