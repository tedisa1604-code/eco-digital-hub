import Image from "next/image";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { searchJobs } from "@/lib/jobs";
import { searchFreelancers } from "@/lib/freelancers";
import { formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { Avatar, timeAgo } from "@/components/ui";
import { HeroSearch } from "@/components/market/hero-search";
import { CategoryIcon, HOME_CATEGORY_SLUGS } from "@/components/market/category-icons";
import { catName } from "@/i18n/categories";
import { EarlyDays } from "@/components/market/early-days";
import { JsonLd } from "@/components/json-ld";
import { reviewVisibleSql } from "@/lib/reputation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const t = await getT(); const locale = await getLocale();
  const STEPS = [1, 2, 3, 4].map((i) => ({ t: t(`home.step${i}Title`), d: t(`home.step${i}Body`) }));
  const WHY = [1, 2, 3, 4].map((i) => ({ t: t(`home.why${i}Title`), d: t(`home.why${i}Body`) }));
  const FAQ = [1, 2, 3, 4, 5].map((i) => [t(`home.faq${i}Q`), t(`home.faq${i}A`)]);
  // Featured freelancers are shown only to signed-in clients (and admins), not to visitors or freelancers.
  const viewer = await getCurrentUser();
  const showTalent = !!viewer && (viewer.roles.includes("client") || viewer.roles.includes("admin"));
  const [categories, jobs, freelancers, stories] = await Promise.all([
    db.select({ id: schema.categories.id, name: schema.categories.name, slug: schema.categories.slug,
      openJobs: sql<number>`(select count(*)::int from jobs j where j.category_id = "categories"."id" and j.status = 'open' and not j.removed_by_admin)` })
      .from(schema.categories).where(eq(schema.categories.isActive, true)).orderBy(schema.categories.sortOrder),
    searchJobs({ page: 1, sort: "newest" }),
    showTalent ? searchFreelancers({ page: 1, sort: "relevance" }) : Promise.resolve(null),
    db.select({ comment: schema.reviews.comment, rating: schema.reviews.rating, title: schema.contracts.title, name: schema.users.fullName })
      .from(schema.reviews).innerJoin(schema.contracts, eq(schema.contracts.id, schema.reviews.contractId))
      .innerJoin(schema.users, eq(schema.users.id, schema.reviews.reviewerId))
      .where(and(gte(schema.reviews.rating, 5), reviewVisibleSql("reviews"), isNotNull(schema.reviews.comment)))
      .orderBy(desc(schema.reviews.createdAt)).limit(3),
  ]);

  // Heading with one highlighted word; the word order differs by language, so the sentence carries a {highlight} slot.
  const [titleA, titleB = ""] = t("home.heroTitle2", { highlight: "\u0000" }).split("\u0000");
  const homeCats = HOME_CATEGORY_SLUGS.map((slug) => categories.find((c) => c.slug === slug)).filter((c): c is (typeof categories)[number] => !!c);
  const I = "h-7 w-7";
  const TRUST = [
    { title: t("home.trust1Title"), body: t("home.trust1Body"), icon: <svg viewBox="0 0 24 24" className={I} aria-hidden><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="m8.5 12 2.5 2.5 4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> },
    { title: t("home.trust2Title"), body: t("home.trust2Body"), icon: <svg viewBox="0 0 24 24" className={I} aria-hidden><path d="M3 9.5 12 4l9 5.5M5 10v7M9.5 10v7M14.5 10v7M19 10v7M3 20h18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> },
    { title: t("home.trust3Title"), body: t("home.trust3Body"), icon: <svg viewBox="0 0 24 24" className={I} aria-hidden><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3Z" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg> },
  ];
  const site = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  return (
    <>
      {/* Lets Google show the site name, logo and a search box for it. */}
      <JsonLd data={{ "@context": "https://schema.org", "@graph": [
        { "@type": "Organization", "@id": `${site}/#org`, name: "Eco Digital Hub", url: `${site}/`, logo: `${site}/icons/icon-512.png`,
          email: "info@ecodigitalhub.com", areaServed: "ET",
          contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", email: "support@ecodigitalhub.com",
            availableLanguage: ["English", "Amharic", "Tigrinya", "Oromo", "Afar", "Arabic", "Somali"] }] },
        { "@type": "WebSite", name: "Eco Digital Hub", url: `${site}/`, inLanguage: ["en", "am", "ti", "om", "aa", "ar", "so"], publisher: { "@id": `${site}/#org` },
          potentialAction: { "@type": "SearchAction", target: `${site}/freelancers?q={search_term_string}`, "query-input": "required name=search_term_string" } },
      ] }} />
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div aria-hidden className="absolute -start-24 -top-24 h-96 w-96 rounded-full bg-brand/30 blur-3xl" />
        {/* Photo: fills the right half on large screens, sits under the text on small ones. */}
        {/* In right-to-left languages it sits on the left, not mirrored (the mug has printed text), and fades into the navy toward the text. */}
        <div className="absolute inset-y-0 right-0 hidden w-[56%] xl:block rtl:left-0 rtl:right-auto rtl:w-[50%]">
          <Image src="/images/hero-photo.webp" alt={t("home.heroPhotoAlt")} fill priority sizes="56vw" className="object-cover object-left rtl:object-[30%_center]" />
          <div aria-hidden className="absolute inset-y-0 right-0 hidden w-48 bg-gradient-to-l from-navy to-transparent rtl:block" />
        </div>
        <div className="container-page relative pb-20 pt-14 md:pt-20 xl:pb-24 xl:pt-20">
          <div className="max-w-2xl xl:max-w-[620px]">
            <h1 className="text-4xl font-bold leading-[1.08] text-white md:text-6xl xl:text-[3.4rem]">
              {titleA}<span className="text-[#2DD4BF]">{t("home.heroHighlight")}</span>{titleB}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-100 md:text-xl xl:max-w-[520px]">{t("home.heroSubtitle2")}</p>
            <div className="xl:max-w-[520px]"><HeroSearch /></div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/dashboard/client/jobs/new" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#0A8370] px-6 text-base font-semibold text-white no-underline hover:bg-brand">
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><rect x="3" y="7" width="18" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
                {t("home.postJob")} <span aria-hidden className="inline-block rtl:rotate-180">→</span>
              </Link>
              <Link href="/freelancers" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 border-white/80 px-6 text-base font-semibold text-white no-underline hover:bg-white/10">
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><circle cx="9" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .7 3.2 2.6 3.6 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                {t("home.findTalent")}
              </Link>
            </div>
            {/* Real facts about the platform, not usage numbers we don't have yet. */}
            <ul className="mt-10 grid gap-5 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-white/25 xl:max-w-[530px]">
              {TRUST.map((x, i) => (
                <li key={x.title} className={`flex items-start gap-2.5 ${i ? "sm:ps-4" : ""} sm:pe-3`}>
                  <span className="mt-0.5 text-[#2DD4BF]">{x.icon}</span>
                  <span><span className="block text-[15px] font-semibold leading-tight text-white">{x.title}</span><span dir="auto" className="mt-0.5 block text-sm leading-snug text-slate-200">{x.body}</span></span>
                </li>))}
            </ul>
          </div>
          <div className="relative mx-auto mt-10 aspect-[892/649] max-w-2xl overflow-hidden rounded-2xl xl:hidden">
            <Image src="/images/hero-photo.webp" alt="" fill sizes="100vw" className="object-cover" />
          </div>
        </div>
        <svg aria-hidden viewBox="0 0 1440 60" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px h-10 w-full text-canvas md:h-14"><path d="M0 40C240 10 480 0 720 22s480 34 720 8V60H0Z" fill="currentColor" /></svg>
      </section>

      {/* Popular categories */}
      <section className="container-page relative -mt-2 py-12" aria-labelledby="cat-h">
        <div className="grid items-center gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <div>
            <h2 id="cat-h" className="text-3xl leading-tight md:text-4xl">{t("home.popularCategories")}</h2>
            <span aria-hidden className="mt-3 block h-1 w-24 rounded-full bg-brand" />
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
            {homeCats.map((c) => (
              <li key={c.id}>
                <Link href={`/jobs?category=${c.id}`} className="card flex h-full flex-col items-center justify-center gap-2 px-2 py-5 text-center no-underline transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md">
                  <CategoryIcon slug={c.slug} className="h-9 w-9 text-navy" />
                  <span className="text-sm font-medium leading-tight text-navy">{catName(c.name, locale)}</span>
                  {c.openJobs > 0 && <span className="text-xs text-slate-600">{t(c.openJobs === 1 ? "home.openJobs_one" : "home.openJobs_other", { n: c.openJobs })}</span>}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/categories" className="card flex h-full flex-col items-center justify-center gap-2 px-2 py-5 text-center no-underline transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md">
                <CategoryIcon slug="more" className="h-9 w-9 text-navy" />
                <span className="text-sm font-medium leading-tight text-navy">{t("home.andMore")}</span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* Featured freelancers: signed-in clients only */}
      {freelancers && <section className="bg-white py-16" aria-labelledby="fl-h">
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
      </section>}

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
