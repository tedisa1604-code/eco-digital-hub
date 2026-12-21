import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getT, getLocale } from "@/i18n/server";
import { catName } from "@/i18n/categories";
import { openJobsInCategorySql } from "@/lib/jobs";
import { talentInCategorySql } from "@/lib/freelancers";
export async function generateMetadata() { const t = await getT(); return { title: t("seo.categoriesTitle"), description: t("seo.categoriesDesc") }; }
export const dynamic = "force-dynamic";
export default async function Categories() {
  const t = await getT(); const locale = await getLocale();
  const c = schema.categories;
  const rows = await db.select({ id: c.id, name: c.name, slug: c.slug, description: c.description,
    jobs: openJobsInCategorySql,
    talent: talentInCategorySql })
    .from(c).where(eq(c.isActive, true)).orderBy(asc(c.sortOrder));
  return (
    <div className="container-page py-10">
      <h1 className="text-3xl">{t("categoriesPage.title")}</h1>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <li key={r.id} className="card p-5">
            <h2 className="text-lg"><Link href={`/categories/${r.slug}`} className="text-navy hover:text-brand">{catName(r.name, locale)}</Link></h2>
            {r.description && <p className="mt-1 text-sm">{r.description}</p>}
            <div className="mt-3 flex gap-4 text-sm">
              <Link href={`/jobs?category=${r.id}`} className="text-brand underline underline-offset-2">{t(r.jobs === 1 ? "categoriesPage.openJobs_one" : "categoriesPage.openJobs_other", { n: r.jobs })}</Link>
              <Link href={`/freelancers?category=${r.id}`} className="text-brand underline underline-offset-2">{t(r.talent === 1 ? "categoriesPage.freelancers_one" : "categoriesPage.freelancers_other", { n: r.talent })}</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
