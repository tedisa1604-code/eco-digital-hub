import Link from "next/link";
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { searchJobs } from "@/lib/jobs";
import { searchFreelancers } from "@/lib/freelancers";
import { formatMoney, LABELS } from "@/lib/validators";
import { Avatar, timeAgo } from "@/components/ui";

export const dynamic = "force-dynamic";

const STEPS = [
  { t: "Post a job or create a profile", d: "Clients describe what they need. Freelancers showcase their skills, portfolio and rates." },
  { t: "Connect and compare", d: "Clients review proposals, shortlist candidates and talk to freelancers before hiring." },
  { t: "Work with a clear contract", d: "Every hire has a contract with agreed scope, amount, deadline and deliverables." },
  { t: "Complete and review", d: "Approve the work, close the contract and leave honest reviews that build trust." },
];
const WHY = [
  { t: "Local and global reach", d: "Hire talent across Ethiopia and Africa, or find clients worldwide." },
  { t: "ETB and USD", d: "Budgets and rates in Ethiopian Birr or US Dollars, always clearly labelled." },
  { t: "Verified profiles", d: "Admins review freelancer profiles and show a verified badge once approved." },
  { t: "Transparent records", d: "Proposals, contracts and reviews are kept on record for both sides." },
];
const FAQ = [
  ["Is it free to join?", "Yes. Creating a client or freelancer account is free. Platform service fees, if any, are shown before you agree to a contract."],
  ["Which currencies are supported?", "Jobs, proposals and rates can be in Ethiopian Birr (ETB) or US Dollars (USD)."],
  ["How do payments work?", "Online payments through Ethiopian providers are being set up. Until a provider is fully connected and tested, no payment is marked as paid on the platform."],
  ["Can organizations and NGOs hire?", "Yes. Individuals, businesses, organizations and NGOs can all register as clients."],
  ["How are freelancers verified?", "Platform administrators review freelancer profiles. Verified freelancers show a badge on their profile and in search results."],
];

export default async function Home() {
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

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div aria-hidden className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand/40 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 left-10 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />
        <div className="container-page relative py-20 md:py-28">
          <p className="badge bg-white/10 text-gold">Eco Digital Hub marketplace</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight text-white md:text-6xl">
            Connecting African Talent with Global Opportunities.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-200">
            Discover skilled professionals, find meaningful projects, and grow your business through one trusted digital marketplace.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/freelancers" className="btn-gold px-6 text-base no-underline">Find Talent</Link>
            <Link href="/jobs" className="btn border border-white/30 bg-white/5 px-6 text-base text-white no-underline hover:bg-white/10">Find Work</Link>
          </div>
          <form action="/jobs" role="search" className="mt-10 flex max-w-xl gap-2 rounded-xl bg-white p-2">
            <label htmlFor="hero-q" className="sr-only">Search jobs</label>
            <input id="hero-q" name="q" className="input border-0 focus:ring-0" placeholder="Search jobs, e.g. WordPress, translation, logo" />
            <button className="btn-primary shrink-0">Search</button>
          </form>
        </div>
      </section>

      {/* Categories */}
      <section className="container-page py-16" aria-labelledby="cat-h">
        <div className="flex items-end justify-between gap-4">
          <h2 id="cat-h" className="text-2xl md:text-3xl">Popular categories</h2>
          <Link href="/categories" className="text-sm font-semibold text-brand">All categories →</Link>
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((c) => (
            <li key={c.id}>
              <Link href={`/jobs?category=${c.id}`} className="card block h-full p-4 no-underline transition hover:border-brand hover:shadow">
                <span className="font-semibold text-navy">{c.name}</span>
                <span className="mt-1 block text-xs text-slate-500">{c.openJobs} open {c.openJobs === 1 ? "job" : "jobs"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured freelancers */}
      <section className="bg-white py-16" aria-labelledby="fl-h">
        <div className="container-page">
          <div className="flex items-end justify-between gap-4">
            <h2 id="fl-h" className="text-2xl md:text-3xl">Featured freelancers</h2>
            <Link href="/freelancers" className="text-sm font-semibold text-brand">Browse talent →</Link>
          </div>
          {freelancers.items.length ? (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {freelancers.items.slice(0, 6).map((f) => (
                <li key={f.id} className="card p-5">
                  <div className="flex items-center gap-3">
                    <Avatar name={f.fullName} url={f.avatarUrl} size={48} />
                    <div className="min-w-0">
                      <Link href={`/freelancers/${f.id}`} className="font-semibold text-navy">{f.fullName}</Link>
                      <p className="truncate text-sm">{f.title}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm">{[f.city, f.country].filter(Boolean).join(", ")}{f.hourlyRate && <> · {formatMoney(f.hourlyRate, f.rateCurrency)}/hr</>}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">{f.skills.slice(0, 4).map((s) => <li key={s} className="badge bg-brand-light text-brand-dark">{s}</li>)}</ul>
                </li>
              ))}
            </ul>
          ) : <p className="mt-6">Freelancer profiles will appear here as professionals join. <Link href="/register?role=freelancer" className="font-semibold text-brand">Create yours</Link>.</p>}
        </div>
      </section>

      {/* Latest jobs */}
      <section className="container-page py-16" aria-labelledby="jobs-h">
        <div className="flex items-end justify-between gap-4">
          <h2 id="jobs-h" className="text-2xl md:text-3xl">Latest jobs</h2>
          <Link href="/jobs" className="text-sm font-semibold text-brand">See all jobs →</Link>
        </div>
        {jobs.items.length ? (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {jobs.items.slice(0, 6).map((j) => (
              <li key={j.id} className="card p-5">
                <Link href={`/jobs/${j.id}`} className="font-semibold text-navy">{j.title}</Link>
                <p className="mt-1 text-sm">{LABELS.projectType[j.projectType]} · {formatMoney(j.budgetMin, j.currency)}–{formatMoney(j.budgetMax, j.currency)} · {j.categoryName}</p>
                <p className="mt-1 text-xs text-slate-500">Posted {timeAgo(j.publishedAt)}</p>
              </li>
            ))}
          </ul>
        ) : <p className="mt-6">No open jobs yet. <Link href="/register?role=client" className="font-semibold text-brand">Post the first one</Link>.</p>}
      </section>

      {/* How it works */}
      <section className="bg-brand-light py-16" aria-labelledby="how-h">
        <div className="container-page">
          <h2 id="how-h" className="text-2xl md:text-3xl">How Eco Digital Hub works</h2>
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
        <h2 id="why-h" className="text-2xl md:text-3xl">Why choose Eco Digital Hub</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WHY.map((w) => <li key={w.t} className="card p-5"><h3 className="text-base">{w.t}</h3><p className="mt-1 text-sm">{w.d}</p></li>)}
        </ul>
      </section>

      {/* Success stories: real 5-star reviews only */}
      <section className="bg-white py-16" aria-labelledby="stories-h">
        <div className="container-page">
          <h2 id="stories-h" className="text-2xl md:text-3xl">Success stories</h2>
          {stories.length ? (
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {stories.map((s, i) => (
                <li key={i} className="card p-5"><p aria-label={`${s.rating} out of 5 stars`} className="text-gold">★★★★★</p>
                  <blockquote className="mt-2 text-sm">“{s.comment}”</blockquote>
                  <p className="mt-3 text-sm font-semibold text-navy">{s.name} <span className="font-normal text-slate-500">· {s.title}</span></p></li>
              ))}
            </ul>
          ) : <p className="mt-4">Stories from completed projects will be shared here, taken from verified reviews.</p>}
        </div>
      </section>

      {/* FAQ */}
      <section className="container-page py-16" aria-labelledby="faq-h">
        <h2 id="faq-h" className="text-2xl md:text-3xl">Frequently asked questions</h2>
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
          <h2 id="join-h" className="text-2xl text-white md:text-3xl">Become a member</h2>
          <p className="mx-auto mt-2 max-w-xl text-brand-light">Join as a client to hire skilled professionals, or as a freelancer to find meaningful work.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/register?role=client" className="btn-gold no-underline">I want to hire</Link>
            <Link href="/register?role=freelancer" className="btn border border-white/40 text-white no-underline hover:bg-white/10">I want to work</Link>
          </div>
        </div>
      </section>
    </>
  );
}
