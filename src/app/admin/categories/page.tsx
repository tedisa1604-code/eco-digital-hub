import { asc, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { CategoryCreate, CategoryRow } from "@/components/admin/actions";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export default async function AdminCategories() {
  const [, t] = await Promise.all([pageUser("admin"), getT()]);
  const c = schema.categories;
  const rows = await db.select({ id: c.id, name: c.name, isActive: c.isActive, jobs: sql<number>`(select count(*)::int from jobs j where j.category_id = "categories"."id")` }).from(c).orderBy(asc(c.sortOrder), asc(c.name));
  return (<div className="max-w-3xl space-y-4">
    <h1 className="text-2xl">{t("admin.categoriesTitle")}</h1>
    <div className="card p-4"><CategoryCreate /></div>
    <ul className="card divide-y divide-slate-100">{rows.map((r) => (
      <li key={r.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
        <span><span className="font-semibold text-navy">{r.name}</span> <span className="text-sm">· {t("admin.jobsCount", { n: r.jobs })}{!r.isActive && ` · ${t("admin.hiddenLabel")}`}</span></span>
        <CategoryRow id={r.id} name={r.name} isActive={r.isActive} /></li>))}</ul>
  </div>);
}
