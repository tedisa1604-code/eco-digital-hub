import Link from "next/link";
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { searchJobs } from "@/lib/jobs";
import { searchFreelancers } from "@/lib/freelancers";
import { formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { Avatar, timeAgo } from "@/components/ui";
import { HeroSearch } from "@/components/market/hero-search";
import { HeroVisual } from "@/components/market/hero-visual";
import { catName } from "@/i18n/categories";
import { EarlyDays } from "@/components/market/early-days";
import { JsonLd } from "@/components/json-ld";

export const dynamic = "force-dynamic";

export default async function Home() {
  const t = await getT(); const locale = await getLocale();
  const STEPS = [1, 2, 3, 4].map((i) => ({ t: t(`home.step${i}Title`), d: t(`home.step${i}Body`) }));
  const WHY = [1, 2, 3, 4].map((i) => ({ t: t(`home.why${i}Title`), d: t(`home.why${i}Body`) }));
  const FAQ = [1, 2, 3, 4, 5].map((i) => [t(`home.faq${i}Q`), t(`home.faq${i}A`)]);
  const [categories, jobs, freelancers, stories] = await Promise.all([
    db.select({ id: schema.categories.id, name: schema.categories.name, slug: schema.categories.slug,
      openJobs: sql<number>`(select count(*)::int from jobs j where j.category_id = "categories"."id" and j.status = 'open' and not j.removed_by_admin)` })
      .from(schema.categories).where(eq(schema.categories.isActive, true)).orderBy(schema.categories.sortOrder).limit(12),
    searchJobs({ page: 1, sort: "newest" }),
    searchFreelancers({ page: 1, sort: "relevance" }),
    db.select({ comment: schema.reviews.comment, rating: schema.reviews.rating, title: schema.contracts.title, name: schema.users.fullName })
      .from(schema.reviews).innerJoin(schema.contracts, eq(schema.contracts.id, schema.reviews.contractId))
      .innerJoin(schema.users, eq(schema.users.id, schema.reviews.reviewerId))
      .where(and(gte(schema.reviews.rating, 5), eq(schema.reviews.hidden, false), isNotNull(schema.reviews.comment)))
      .orderBy(desc(schema.reviews.createdAt)).limit(3),
  ]);

  const site = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  return (
    <>
      {/* Lets Google show the site name, logo and a search box for it. */}
      <JsonLd data={{ "@context": "https://schema.org", "@graph": [
        { "@type": "Organization", "@id": `${site}/#org`, name: "Eco Digital Hub", url: `${site}/`, logo: `${site}/icon.svg` },
        { "@type": "WebSite", name: "Eco Digital Hub", url: `${site}/`, inLanguage: ["en", "am", "ti"], publisher: { "@id": `${site}/#org` },
          potentialAction: { "@type": "SearchAction", target: `${site}/freelancers?q={search_term_string}`, "query-input": "required name=search_term_string" } },
      ] }} />
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div aria-hidden className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand/40 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 left-10 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />
        <div className="container-page relative grid items-center gap-10 py-20 md:py-28 lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_480px]">
          <div className="min-w-0">
          <p className="badge bg-white/10 text-gold">{t("home.badge")}</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight text-white md:text-6xl">{t("home.heroTitle")}</h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-200">{t("home.heroSubtitle")}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/freelancers" className="btn-gold px-6 text-base no-underline">{t("home.findTalent")}</Link>
            <Link href="/jobs" className="btn border border-white/30 bg-white/5 px-6 text-base text-white no-underline hover:bg-white/10">{t("home.findWork")}</Link>
          </div>
          <HeroSearch />
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* Categories */}
      <section className="container-page py-16" aria-labelledby="cat-h">
        <div className="flex items-end justify-between gap-4">
          <h2 id="cat-h" className="text-2xl md:text-3xl">{t("home.popularCategories")}</h2>
          <Link href="/categories" className="text-sm font-semibold text-brand">{t("home.allCategories")}</Link>
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((c) => (
            <li key={c.id}>
              <Link href={`/jobs?category=${c.id}`} className="card block h-full p-4 no-underline transition hover:border-brand hover:shadow">
                <span className="font-semibold text-navy">{catName(c.name, locale)}</span>
                <span className="mt-1 block text-xs text-slate-500">{t(c.openJobs === 1 ? "home.openJobs_one" : "home.openJobs_other", { n: c.openJobs })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured freelancers */}
      <section className="bg-white py-16" aria-labelledby="fl-h">
        <div className="container-page">
          <div className="flex items-end justify-between gap-4">
            <h2 id="fl-h" className="text-2xl md:text-3xl">{t("home.featuredFreelancers")}</h2>
            <Link href="/freelancers" className="text-sm font-semibold text-brand">{t("home.browseTalent")}</Link>
          </div>
          {freelancers.items.length ? (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {freelancers.items.slice(0, 6).map((f) => (
                <li key={f.id} className="card p-5">
                  <div className="flex items-center gap-3">
                    <Avatar name={f.fullName} url={f.avatarUrl} size={48} />
                    <div className="min-w-0">
                      <Link href={`/freelancers/${f.id}`} className="font-semibold text-navy">{f.fullName}</Link>
                      <p className="line-clamp-2 text-sm">{f.headline || f.title}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm">{[f.city, f.country].filter(Boolean).join(", ")}{f.hourlyRate && <> · {formatMoney(f.hourlyRate, f.rateCurrency)}{t("common.perHour")}</>}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">{f.skills.slice(0, 4).map((s) => <li key={s} className="badge bg-brand-light text-brand-dark">{s}</li>)}</ul>
                </li>
              ))}
            </ul>
          ) : <p className="mt-6">{t("home.noFreelancers")} <Link href="/register?role=freelancer" className="font-semibold text-brand">{t("home.createYours")}</Link>.</p>}
        </div>
      </section>

      {/* Latest jobs */}
      <section className="container-page py-16" aria-labelledby="jobs-h">
        <div className="flex items-end justify-between gap-4">
          <h2 id="jobs-h" className="text-2xl md:text-3xl">{t("home.latestJobs")}</h2>
          <Link href="/jobs" className="text-sm font-semibold text-brand">{t("home.seeAllJobs")}</Link>
        </div>
        <nav aria-label={t("home.quickFilters")} className="mt-4 flex flex-wrap gap-2">
          {([["/jobs?work=remote", "quickRemote"], ["/jobs?experience=entry", "quickEntry"], ["/jobs?work=onsite", "quickOnsite"], ["/jobs?type=hourly", "quickHourly"]] as const).map(([href, k]) => (
            <Link key={k} href={href} className="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-navy no-underline hover:border-brand hover:text-brand">{t(`home.${k}`)}</Link>))}
        </nav>
        {jobs.items.length ? (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {jobs.items.slice(0, 6).map((j) => (
              <li key={j.id} className={`card p-5 ${j.featured ? "border-gold" : ""}`}>
                {j.featured && <p className="mb-1 text-xs font-semibold text-[#8a5a00]">★ {t("jobs.featured")}</p>}
                <Link href={`/jobs/${j.id}`} className="font-semibold text-navy">{j.title}</Link>
                <p className="mt-1 text-sm">{t(`labels.work.${j.workArrangement}`)}{j.workArrangement !== "remote" && j.workCity ? ` (${j.workCity})` : ""} · {t(`labels.projectType.${j.projectType}`)} · {formatMoney(j.budgetMin, j.currency)}–{formatMoney(j.budgetMax, j.currency)} · {catName(j.categoryName, locale)}</p>
                <p className="mt-1 text-xs text-slate-500">{t("home.postedAgo", { ago: timeAgo(j.publishedAt, t) })}</p>
              </li>
            ))}
          </ul>
        ) : <p className="mt-6">{t("home.noJobs")} <Link href="/register?role=client" className="font-semibold text-brand">{t("home.postFirst")}</Link>.</p>}
        {jobs.total < 10 && <div className="mt-8"><EarlyDays t={t} focus="home" /></div>}
      </section>

      {/* How it works */}
      <section className="bg-brand-light py-16" aria-labelledby="how-h">
        <div className="container-page">
          <h2 id="how-h" className="text-2xl md:text-3xl">{t("home.howTitle")}</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.t}>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
                <h3 className="mt-3 text-lg">{s.t}</h3><p className="mt-1 text-sm">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Why */}
      <section className="container-page py-16" aria-labelledby="why-h">
        <h2 id="why-h" className="text-2xl md:text-3xl">{t("home.whyTitle")}</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WHY.map((w) => <li key={w.t} className="card p-5"><h3 className="text-base">{w.t}</h3><p className="mt-1 text-sm">{w.d}</p></li>)}
        </ul>
      </section>

      {/* Success stories: real 5-star reviews only */}
      <section className="bg-white py-16" aria-labelledby="stories-h">
        <div className="container-page">
          <h2 id="stories-h" className="text-2xl md:text-3xl">{t("home.storiesTitle")}</h2>
          {stories.length ? (
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {stories.map((s, i) => (
                <li key={i} className="card p-5"><p aria-label={t("home.starsLabel", { n: s.rating })} className="text-gold">★★★★★</p>
                  <blockquote className="mt-2 text-sm">“{s.comment}”</blockquote>
                  <p className="mt-3 text-sm font-semibold text-navy">{s.name} <span className="font-normal text-slate-500">· {s.title}</span></p></li>
              ))}
            </ul>
          ) : <p className="mt-4">{t("home.storiesEmpty")}</p>}
        </div>
      </section>

      {/* FAQ */}
      <section className="container-page py-16" aria-labelledby="faq-h">
        <h2 id="faq-h" className="text-2xl md:text-3xl">{t("home.faqTitle")}</h2>
        <div className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold text-navy marker:hidden">
                <span className="flex items-center justify-between gap-4">{q}<span aria-hidden className="text-brand transition group-open:rotate-45">+</span></span>
              </summary>
              <p className="mt-2 text-sm">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container-page" aria-labelledby="join-h">
        <div className="rounded-2xl bg-brand px-6 py-12 text-center text-white md:px-12">
          <h2 id="join-h" className="text-2xl text-white md:text-3xl">{t("home.joinTitle")}</h2>
          <p className="mx-auto mt-2 max-w-xl text-white">{t("home.joinBody")}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/register?role=client" className="btn-gold no-underline">{t("home.iWantToHire")}</Link>
            <Link href="/register?role=freelancer" className="btn border border-white/40 text-white no-underline hover:bg-white/10">{t("home.iWantToWork")}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
