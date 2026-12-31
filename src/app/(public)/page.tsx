import Image from "next/image";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { and, desc, eq, gte, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { openJobsInCategorySql, searchJobs } from "@/lib/jobs";
import { feeQuote } from "@/lib/payments/fees";
import { chapaEnabled } from "@/lib/payments/chapa";
import { searchFreelancers, talentInCategorySql } from "@/lib/freelancers";
import { formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { Avatar } from "@/components/ui";
import { RoleCategories, RoleProvider, RoleSearch } from "@/components/home/role";
import { FeeCalculator } from "@/components/home/fee-calculator";
import { JobTile } from "@/components/market/job-tile";
import { CategoryIcon, HOME_CATEGORY_SLUGS } from "@/components/market/category-icons";
import { catName } from "@/i18n/categories";
import { EarlyDays } from "@/components/market/early-days";
import { JsonLd } from "@/components/json-ld";
import { reviewVisibleSql } from "@/lib/reputation";
import { latestServices } from "@/lib/services";
import { ServiceCard } from "@/components/market/service-card";

export const dynamic = "force-dynamic";

export default async function Home() {
  const t = await getT(); const locale = await getLocale();
  const STEPS = [1, 2, 3, 4].map((i) => ({ t: t(`home.step${i}Title`), d: t(`home.step${i}Body`) }));
  const BADGES = ["b_verifiedFreelancer", "b_idVerified", "b_paymentVerified"].map((k) => ({ t: t(`trust.${k}`), d: t(`trust.${k}Body`) }));
  const FAQ = [1, 2, 3, 4, 5].map((i) => [t(`home.faq${i}Q`), t(`home.faq${i}A`)]);
  // Featured freelancers are shown only to signed-in clients (and admins), not to visitors or freelancers.
  const viewer = await getCurrentUser();
  const showTalent = !!viewer && (viewer.roles.includes("client") || viewer.roles.includes("admin"));
  const [categories, jobs, freelancers, reviews, fees, services] = await Promise.all([
    db.select({ id: schema.categories.id, name: schema.categories.name, slug: schema.categories.slug,
      openJobs: openJobsInCategorySql, talent: talentInCategorySql })
      .from(schema.categories).where(eq(schema.categories.isActive, true)).orderBy(schema.categories.sortOrder),
    searchJobs({ page: 1, sort: "newest" }),
    showTalent ? searchFreelancers({ page: 1, sort: "relevance" }) : Promise.resolve(null),
    db.select({ comment: schema.reviews.comment, rating: schema.reviews.rating, reviewerId: schema.reviews.reviewerId, title: schema.contracts.title, name: schema.users.fullName })
      .from(schema.reviews).innerJoin(schema.contracts, eq(schema.contracts.id, schema.reviews.contractId))
      .innerJoin(schema.users, eq(schema.users.id, schema.reviews.reviewerId))
      .where(and(gte(schema.reviews.rating, 5), reviewVisibleSql("reviews"), isNotNull(schema.reviews.comment)))
      .orderBy(desc(schema.reviews.createdAt)).limit(30),
    feeQuote(0),
    latestServices(4),
  ]);
  // One review per person, and only once three different people have left one: two reviews from the same contract don't prove much.
  const stories = reviews.filter((r, i) => reviews.findIndex((x) => x.reviewerId === r.reviewerId) === i).slice(0, 3);

  // Heading with one highlighted word; the word order differs by language, so the sentence carries a {highlight} slot.
  const [titleA, titleB = ""] = t("home.heroTitle2", { highlight: "\u0000" }).split("\u0000");
  const homeCats = HOME_CATEGORY_SLUGS.map((slug) => categories.find((c) => c.slug === slug)).filter((c): c is (typeof categories)[number] => !!c);
  const site = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  return (
    <RoleProvider>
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
        {/* Illustration (source: docs/art/hero-ethiopia.svg): habesha dress, coffee set, mesob, Aksum and the Tigray mountains. Fills the right half on large screens, comes right after the heading on small ones. */}
        {/* In right-to-left languages it sits on the left, not mirrored (so the laptop logo reads correctly), and fades into the navy toward the text. */}
        <div className="absolute inset-y-0 right-0 hidden w-[51%] lg:block rtl:left-0 rtl:right-auto rtl:w-[50%]">
          <Image src="/images/hero-ethiopia.webp" alt={t("home.heroPhotoAlt")} fill priority sizes="51vw" className="object-cover object-left rtl:object-[30%_center]" />
          <div aria-hidden className="absolute inset-y-0 right-0 hidden w-48 bg-gradient-to-l from-navy to-transparent rtl:block" />
        </div>
        <div className="container-page relative pb-16 pt-10 md:pt-14 lg:pb-20">
          <div className="max-w-2xl lg:max-w-[450px] xl:max-w-[620px]">
            <h1 className="text-4xl font-bold leading-[1.08] text-white md:text-6xl lg:text-[2.75rem] xl:text-[3.4rem]">
              {titleA}<span className="text-[#2DD4BF]">{t("home.heroHighlight")}</span>{titleB}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-100 md:text-xl xl:max-w-[520px]">{t("home.heroSubtitle2")}</p>
            <div className="relative mt-6 aspect-[16/10] overflow-hidden rounded-2xl lg:hidden">
              <Image src="/images/hero-ethiopia.webp" alt={t("home.heroPhotoAlt")} fill priority sizes="(min-width: 1024px) 1px, 100vw" className="object-cover" />
            </div>
            <div className="xl:max-w-[520px]"><RoleSearch signedIn={!!viewer} /></div>
            {/* Facts about the platform, not usage numbers we don't have yet. */}
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-200">
              {[t("early.free"), t("home.trust2Title"), t("home.why2Title"), t("home.trust3Title")].map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
        </div>
        <svg aria-hidden viewBox="0 0 1440 60" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px h-10 w-full text-canvas md:h-14"><path d="M0 40C240 10 480 0 720 22s480 34 720 8V60H0Z" fill="currentColor" /></svg>
      </section>

      {/* Categories: follow the choice made in the hero */}
      <section className="container-page pb-12 pt-8" aria-labelledby="cat-h">
        <h2 id="cat-h" className="mb-6 text-2xl md:text-3xl">{t("home.popularCategories")}</h2>
        <RoleCategories items={homeCats.map((c) => ({ id: c.id, name: catName(c.name, locale), jobs: c.openJobs, talent: c.talent, icon: <CategoryIcon slug={c.slug} className="h-7 w-7" /> }))}
          more={<><span className="shrink-0 text-brand"><CategoryIcon slug="more" className="h-7 w-7" /></span><span className="font-semibold leading-snug text-navy">{t("jobs.allCategories")}</span></>} />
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

      {services.length > 0 && <section className="bg-white py-16" aria-labelledby="services-h"><div className="container-page">
        <div className="flex items-end justify-between gap-4"><div><h2 id="services-h" className="text-2xl md:text-3xl">{t("services.title")}</h2><p className="mt-1">{t("services.lead")}</p></div>
          <Link href="/services" className="shrink-0 text-sm font-semibold text-brand">{t("common.viewAll")}</Link></div>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{services.map((s) => <li key={s.id}><ServiceCard s={s} t={t} /></li>)}</ul></div></section>}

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
        <div className={`mt-6 grid items-start gap-5 ${jobs.total < 10 ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" : ""}`}>
          {jobs.items.length ? (
            <div className="card overflow-hidden [&>article:last-child]:border-b-0">{jobs.items.slice(0, 6).map((j) => <JobTile key={j.id} job={j} canSave={false} t={t} />)}</div>
          ) : <p>{t("home.noJobs")} <Link href="/register?role=client" className="font-semibold text-brand">{t("home.postFirst")}</Link>.</p>}
          {jobs.total < 10 && <EarlyDays t={t} focus="home" />}
        </div>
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

      {/* Fees and payment: the live fee settings, what works today and what doesn't yet */}
      <section className="bg-navy py-16 text-slate-200" aria-labelledby="pay-h">
        <div className="container-page grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-4">
            <h2 id="pay-h" className="text-2xl text-white md:text-3xl">{t("pricingPage.howTitle")}</h2>
            <p className="leading-relaxed">{t("pricingPage.howBody")}</p>
            {!chapaEnabled() && <p className="font-medium text-gold">{t("pricingPage.notLive")}</p>}
            <p className="leading-relaxed">{t("trust.p1")}</p>
            <p className="flex flex-wrap gap-x-6"><Link href="/pricing" className="inline-flex min-h-[44px] items-center font-semibold text-white underline">{t("pricingPage.title")}</Link>
              <Link href="/legal" className="inline-flex min-h-[44px] items-center font-semibold text-white underline">{t("legal.indexTitle")}</Link></p>
          </div>
          <FeeCalculator clientPct={fees.clientPct} freelancerPct={fees.freelancerPct} />
        </div>
      </section>

      {/* What the badges prove, and what they don't */}
      <section className="bg-white py-16" aria-labelledby="badges-h">
        <div className="container-page grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <div>
            <h2 id="badges-h" className="text-2xl md:text-3xl">{t("trust.title")}</h2>
            <Link href="/trust" className="mt-3 inline-flex min-h-[44px] items-center font-semibold text-brand underline">{t("trust.badge")}</Link>
          </div>
          <dl className="divide-y divide-slate-200">
            {BADGES.map((b) => <div key={b.t} className="py-5 first:pt-0 last:pb-0"><dt className="font-semibold text-navy">{b.t}</dt><dd className="mt-1 text-sm leading-relaxed">{b.d}</dd></div>)}
          </dl>
        </div>
      </section>

      {/* Success stories: real 5-star reviews from at least three different people */}
      {stories.length === 3 && <section className="container-page pt-16" aria-labelledby="stories-h">
        <h2 id="stories-h" className="text-2xl md:text-3xl">{t("home.storiesTitle")}</h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {stories.map((s) => (
            <li key={s.reviewerId} className="card p-5"><p role="img" aria-label={t("home.starsLabel", { n: s.rating })} className="text-gold">★★★★★</p>
              <blockquote className="mt-2 text-sm">“{s.comment}”</blockquote>
              <p className="mt-3 text-sm font-semibold text-navy">{s.name} <span className="font-normal text-slate-500">· {s.title}</span></p></li>
          ))}
        </ul>
      </section>}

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
    </RoleProvider>
  );
}
