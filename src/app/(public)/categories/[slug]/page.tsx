import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getT, getLocale } from "@/i18n/server";
import { catName } from "@/i18n/categories";
import { searchJobs } from "@/lib/jobs";
import { searchFreelancers } from "@/lib/freelancers";
import { jobQuerySchema, freelancerQuerySchema } from "@/lib/validators";
import { getCurrentUser } from "@/lib/auth";
import { JobTile } from "@/components/market/job-tile";
import { FramedAvatar } from "@/components/market/framed-avatar";
import { TrustBadges } from "@/components/trust-badges";
import { JsonLd } from "@/components/json-ld";

export const dynamic = "force-dynamic";

async function findCategory(slug: string) {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  const [c] = await db.select().from(schema.categories).where(and(eq(schema.categories.slug, slug), eq(schema.categories.isActive, true)));
  return c ?? null;
}

/** A landing page per category, so searches like "graphic design freelancers Ethiopia" can find a page made for them. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await findCategory((await params).slug);
  if (!c) return { robots: { index: false } };
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const cat = catName(c.name, locale);
  const title = t("seo.catTitle", { cat }), description = t("seo.catDesc", { cat });
  return { title, description, openGraph: { title, description, type: "website" } };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const c = await findCategory((await params).slug);
  if (!c) notFound();
  const [t, locale, viewer] = await Promise.all([getT(), getLocale(), getCurrentUser()]);
  const cat = catName(c.name, locale);
  const [jobs, talent, others] = await Promise.all([
    searchJobs(jobQuerySchema.parse({ category: c.id })),
    searchFreelancers(freelancerQuerySchema.parse({ category: c.id })),
    db.select({ name: schema.categories.name, slug: schema.categories.slug }).from(schema.categories)
      .where(eq(schema.categories.isActive, true)).orderBy(asc(schema.categories.sortOrder)),
  ]);
  const canSave = !!viewer?.roles.includes("freelancer");
  // Like the home page, freelancer cards are shown to signed-in clients (and admins) only.
  const showTalent = !!viewer && (viewer.roles.includes("client") || viewer.roles.includes("admin"));
  const site = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  return (
    <div className="container-page py-10">
      <JsonLd data={{ "@context": "https://schema.org", "@graph": [
        { "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: t("seo.categoriesLink"), item: `${site}/categories` },
          { "@type": "ListItem", position: 2, name: cat, item: `${site}/categories/${c.slug}` }] },
        { "@type": "CollectionPage", name: t("seo.catTitle", { cat }), description: t("seo.catDesc", { cat }), url: `${site}/categories/${c.slug}`, inLanguage: locale },
      ] }} />
      <nav aria-label={t("common.breadcrumb")} className="text-sm"><Link href="/categories" className="text-brand underline underline-offset-2">{t("seo.categoriesLink")}</Link> / <span>{cat}</span></nav>
      <h1 className="mt-3 text-3xl">{t("seo.catH1", { cat })}</h1>
      <p className="mt-3 max-w-3xl leading-relaxed">{t("seo.catIntro", { cat })}</p>
      {c.description && locale === "en" && <p className="mt-2 max-w-3xl text-slate-600">{c.description}</p>}

      <section aria-labelledby="cat-jobs" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="cat-jobs" className="text-xl">{t("seo.catJobsH")} <span className="text-base font-normal text-slate-600">({jobs.total})</span></h2>
          {jobs.total > 0 && <Link href={`/jobs?category=${c.id}`} className="font-semibold text-brand">{t("seo.catSeeAllJobs")} <span aria-hidden className="inline-block rtl:rotate-180">→</span></Link>}
        </div>
        {jobs.items.length ? (
          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {jobs.items.slice(0, 6).map((j) => <JobTile key={j.id} job={j} canSave={canSave} t={t} />)}
          </div>
        ) : <p className="mt-3 text-slate-600">{t("seo.catNoJobs")} <Link href="/dashboard/client/jobs/new" className="text-brand underline underline-offset-2">{t("footer.postJob")}</Link></p>}
      </section>

      {showTalent && <section aria-labelledby="cat-talent" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="cat-talent" className="text-xl">{t("seo.catTalentH")} <span className="text-base font-normal text-slate-600">({talent.total})</span></h2>
          {talent.total > 0 && <Link href={`/freelancers?category=${c.id}`} className="font-semibold text-brand">{t("seo.catSeeAllTalent")} <span aria-hidden className="inline-block rtl:rotate-180">→</span></Link>}
        </div>
        {talent.items.length ? (
          <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {talent.items.slice(0, 6).map((f) => (
              <li key={f.id} className="card flex items-start gap-3 p-5">
                <FramedAvatar name={f.fullName} url={f.avatarUrl} size={56} />
                <div className="min-w-0">
                  <h3 className="text-base"><Link href={`/freelancers/${f.id}`} className="text-navy hover:text-brand">{f.fullName}</Link></h3>
                  <TrustBadges rep={f.rep} t={t} className="my-1" />
                  <p className="line-clamp-2 text-sm font-medium text-navy">{f.headline || f.title}</p>
                  <p className="text-xs text-slate-600">{[f.city, f.country].filter(Boolean).join(", ")}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-slate-600">{t("seo.catNoTalent")} <Link href="/register?role=freelancer" className="text-brand underline underline-offset-2">{t("footer.createProfile")}</Link></p>}
      </section>}

      <section aria-labelledby="cat-others" className="mt-12">
        <h2 id="cat-others" className="text-xl">{t("seo.otherCats")}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {others.filter((o) => o.slug !== c.slug).map((o) => (
            <li key={o.slug}><Link href={`/categories/${o.slug}`} className="badge bg-white text-navy no-underline ring-1 ring-slate-200 hover:text-brand">{catName(o.name, locale)}</Link></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
