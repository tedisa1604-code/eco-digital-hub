import Link from "next/link";
import { and, count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { loadAccount, loadFreelancer, completion } from "@/lib/profile";
import { freelancerFeed } from "@/lib/feed";
import { formatMoney } from "@/lib/validators";
import { Avatar, timeAgo } from "@/components/ui";
import { JobTile } from "@/components/market/job-tile";
import { JobFilters } from "@/components/market/filters";
import { FilterSheet } from "@/components/market/filter-sheet";
import { activeCategories } from "@/lib/categories";
import type { SP } from "@/lib/params";
import { getLocale, getT } from "@/i18n/server";
import { formatWeekday } from "@/i18n/dates";
import { paymentHistory, totals, monthly } from "@/lib/payments/history";
import { viewSeries } from "@/lib/views";
import { ViewStats } from "@/components/market/view-stats";
import { MoneySummary } from "@/components/dash/money-summary";

export const dynamic = "force-dynamic";
const TABS = ["best", "recent", "saved", "invited"] as const;
type Tab = (typeof TABS)[number];

function greetingKey() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Addis_Ababa" }).format(new Date()));
  return h < 12 ? "feed.greetingMorning" : h < 18 ? "feed.greetingAfternoon" : "feed.greetingEvening";
}

export default async function FreelancerHome({ searchParams }: { searchParams: SP }) {
  const [user, t, locale] = await Promise.all([pageUser("freelancer"), getT(), getLocale()]);
  const sp = await searchParams;
  const tab: Tab = TABS.find((k) => k === sp.tab) ?? "best";
  const tabLabel = (k: Tab) => t(k === "invited" ? "feed.invitations" : `feed.${k}`);
  const p = schema.proposals; const mine = eq(p.freelancerId, user.id);
  const [u, f, jobs, [sub], [viewed], [active], [done], invites] = await Promise.all([
    loadAccount(user.id), loadFreelancer(user.id), freelancerFeed(user.id, tab),
    db.select({ n: count() }).from(p).where(and(mine, sql`${p.status} <> 'withdrawn'`)),
    db.select({ n: count() }).from(p).where(and(mine, isNotNull(p.viewedAt))),
    db.select({ n: count() }).from(schema.contracts).where(and(eq(schema.contracts.freelancerId, user.id), inArray(schema.contracts.status, ["active", "submitted_for_review", "revision_requested"]))),
    db.select({ n: count() }).from(schema.contracts).where(and(eq(schema.contracts.freelancerId, user.id), eq(schema.contracts.status, "completed"))),
    db.select({ id: schema.invitations.id, jobId: schema.jobs.id, title: schema.jobs.title, at: schema.invitations.createdAt })
      .from(schema.invitations).innerJoin(schema.jobs, eq(schema.jobs.id, schema.invitations.jobId))
      .where(and(eq(schema.invitations.freelancerId, user.id), eq(schema.invitations.status, "pending"), eq(schema.jobs.status, "open"))).orderBy(desc(schema.invitations.createdAt)).limit(5),
  ]);
  const [pay, views, categories] = await Promise.all([paymentHistory(user, "freelancer"), viewSeries("freelancer", user.id, 30), activeCategories()]);
  const m = monthly(pay, "freelancer");
  const sum = totals(pay)[m.currency];
  const c = completion(u, f);
  const first = user.fullName.split(" ")[0];
  const today = formatWeekday(new Date(), locale);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-6">
        {/* Phones: straight to search and jobs, like an app. The heart shows saved jobs. */}
        <div className="flex gap-3 lg:hidden">
          <form action="/jobs" role="search" className="relative min-w-0 flex-1">
            <label htmlFor="app-q" className="sr-only">{t("feed.searchJobs")}</label>
            <svg aria-hidden className="pointer-events-none absolute start-4 top-3.5 text-slate-500" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5L21 21" /></svg>
            <input id="app-q" name="q" type="search" enterKeyHint="search" placeholder={t("feed.searchJobs")} className="input h-[50px] rounded-xl ps-12 text-base" />
          </form>
          <Link href={`/dashboard/freelancer?tab=${tab === "saved" ? "best" : "saved"}`} aria-label={t("feed.saved")} aria-current={tab === "saved" ? "page" : undefined}
            className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full border-2 border-brand text-brand">
            <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill={tab === "saved" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 10-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 000-7.8z" /></svg>
          </Link>
        </div>
        <section className="hidden overflow-hidden rounded-2xl bg-navy lg:block p-6 text-white sm:p-8">
          <p className="text-sm text-slate-300">{today}</p>
          <h1 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">{t(greetingKey(), { name: first })}</h1>
          <form action="/jobs" role="search" className="mt-5 flex max-w-xl gap-2">
            <label htmlFor="feed-q" className="sr-only">{t("feed.searchJobs")}</label>
            <input id="feed-q" name="q" placeholder={t("feed.searchJobs")} className="input h-11 min-w-0 rounded-full border-0 px-5" />
            <button className="btn-primary h-11 shrink-0 bg-brand">{t("common.search")}</button>
          </form>
        </section>

        <section aria-labelledby="feed-h" className="-mx-4 border-slate-200 bg-canvas sm:-mx-6 lg:mx-0 lg:rounded-2xl lg:border lg:bg-white">
          <div className="px-5 sm:px-6 lg:pt-5">
            <h2 id="feed-h" className="sr-only text-xl lg:not-sr-only">{t("feed.title")}</h2>
            <nav aria-label={t("feed.tabsLabel")} className="flex gap-6 overflow-x-auto border-b border-slate-200 lg:mt-4">
              {TABS.map((k) => (
                <Link key={k} href={`/dashboard/freelancer?tab=${k}`} aria-current={tab === k ? "page" : undefined}
                  className={`-mb-px whitespace-nowrap border-b-2 py-3 text-[15px] font-semibold no-underline lg:pt-0 lg:text-sm ${k === "saved" && tab !== "saved" ? "hidden lg:block" : ""} ${tab === k ? "border-navy text-navy" : "border-transparent text-slate-500 hover:text-navy"}`}>{tabLabel(k)}</Link>))}
            </nav>
            {tab !== "invited" && <p className="hidden py-3 text-sm text-slate-600 lg:block">{t(`feed.${tab}Hint`)}</p>}
          </div>
          {jobs.length ? jobs.map((j) => <JobTile key={j.id} job={j} canSave t={t} />) : (
            <p className="border-t border-slate-200 px-6 py-10 text-center text-sm">
              {tab === "saved" ? t("feed.savedEmpty") : tab === "invited" ? `${t("feed.invitations")}: 0 ·` : t("feed.noJobs")}{" "}
              {tab !== "saved" && <Link href="/jobs" className="font-semibold text-brand">{t("feed.searchAll")}</Link>}</p>)}
          {jobs.length > 0 && <div className="p-5 text-center"><Link href="/jobs" className="btn-secondary no-underline">{t("feed.searchMore")}</Link></div>}
        </section>
        <FilterSheet><JobFilters categories={categories} q={{}} t={t} idp="sheet" /></FilterSheet>
      </div>

      <aside className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center">
          <div className="flex justify-center"><Avatar name={user.fullName} url={u.avatarUrl} size={72} /></div>
          <Link href={`/freelancers/${user.id}`} className="mt-3 block text-lg font-semibold text-navy hover:text-brand">{user.fullName}</Link>
          <p className="text-sm">{f.profile?.title ?? t("feed.addTitle")}</p>
          {f.profile?.hourlyRate && <p className="mt-1 text-sm font-medium text-navy">{formatMoney(f.profile.hourlyRate, f.profile.rateCurrency)}{t("common.perHour")}</p>}
          <div className="mt-4 text-start">
            <div className="flex justify-between text-xs"><span className="font-semibold text-navy">{t("feed.completeness")}</span><span>{c.pct}%</span></div>
            <div className="mt-1.5 h-2 rounded-full bg-slate-200" role="progressbar" aria-valuenow={c.pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("feed.completeness")}>
              <div className="h-2 rounded-full bg-brand" style={{ width: `${c.pct}%` }} /></div>
            {c.missing.length > 0 && <p className="mt-2 text-xs">{t("feed.nextStep", { item: t(c.missing[0]) })}</p>}
          </div>
          <Link href={c.pct < 60 ? "/onboarding/freelancer" : "/dashboard/freelancer/profile"} className="btn-secondary mt-4 w-full border-brand text-brand no-underline">
            {c.pct < 60 ? t("feed.completeProfile") : t("feed.editProfile")}</Link>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="prop-h">
          <h2 id="prop-h" className="text-base">{t("feed.proposals")}</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-slate-500">{t("feed.submitted")}</dt><dd className="text-xl font-semibold text-navy">{sub.n}</dd></div>
            <div><dt className="text-slate-500">{t("feed.viewed")}</dt><dd className="text-xl font-semibold text-navy">{viewed.n}</dd></div>
            <div><dt className="text-slate-500">{t("feed.activeContracts")}</dt><dd className="text-xl font-semibold text-navy">{active.n}</dd></div>
            <div><dt className="text-slate-500">{t("feed.completedJobs")}</dt><dd className="text-xl font-semibold text-navy">{done.n}</dd></div>
          </dl>
          <Link href="/dashboard/freelancer/proposals" className="mt-3 inline-block text-sm font-semibold text-brand">{t("feed.myProposals")}</Link>
        </section>

        {invites.length > 0 && (
          <section className="rounded-2xl border border-gold bg-gold/10 p-5" aria-labelledby="inv-h">
            <h2 id="inv-h" className="text-base">{t("feed.invitations")}</h2>
            <ul className="mt-2 space-y-2 text-sm">{invites.map((i) => <li key={i.id}><Link href={`/jobs/${i.jobId}`} className="font-semibold text-navy">{i.title}</Link><span className="block text-xs text-slate-500">{timeAgo(i.at, t)}</span></li>)}</ul>
          </section>)}

<ViewStats label={t("views.profileTitle")} data={views} t={t}
          hint={views.last7 === 0 ? t("views.profileTip") : undefined} />
        <MoneySummary title={t("feed.earnings")} total={formatMoney(sum?.net ?? 0, m.currency)} waiting={sum?.waiting ? formatMoney(sum.waiting, m.currency) : null}
          months={m.months} currency={m.currency} locale={locale} t={t} empty={t("feed.earningsBody")} />
      </aside>
    </div>
  );
}
