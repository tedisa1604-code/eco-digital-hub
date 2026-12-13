import Link from "next/link";
import { and, count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { loadAccount, loadFreelancer, completion } from "@/lib/profile";
import { freelancerFeed } from "@/lib/feed";
import { formatMoney } from "@/lib/validators";
import { Avatar, timeAgo } from "@/components/ui";
import { JobTile } from "@/components/market/job-tile";
import type { SP } from "@/lib/params";

export const dynamic = "force-dynamic";
const TABS = [["best", "Best Matches"], ["recent", "Most Recent"], ["saved", "Saved Jobs"]] as const;

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Addis_Ababa" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function FreelancerHome({ searchParams }: { searchParams: SP }) {
  const user = await pageUser("freelancer");
  const sp = await searchParams;
  const tab = (["best", "recent", "saved"].includes(String(sp.tab)) ? sp.tab : "best") as "best" | "recent" | "saved";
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
  const c = completion(u, f);
  const first = user.fullName.split(" ")[0];
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-6">
        <section className="overflow-hidden rounded-2xl bg-navy p-6 text-white sm:p-8">
          <p className="text-sm text-slate-300">{today}</p>
          <h1 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">{greeting()}, {first}</h1>
          <form action="/jobs" role="search" className="mt-5 flex max-w-xl gap-2">
            <label htmlFor="feed-q" className="sr-only">Search for jobs</label>
            <input id="feed-q" name="q" placeholder="Search for jobs" className="input h-11 rounded-full border-0 px-5" />
            <button className="btn-primary h-11 shrink-0 bg-brand">Search</button>
          </form>
        </section>

        <section aria-labelledby="feed-h" className="rounded-2xl border border-slate-200 bg-white">
          <div className="px-5 pt-5 sm:px-6">
            <h2 id="feed-h" className="text-xl">Jobs you might like</h2>
            <nav aria-label="Job feed" className="mt-4 flex gap-6 border-b border-slate-200">
              {TABS.map(([k, l]) => (
                <Link key={k} href={`/dashboard/freelancer?tab=${k}`} aria-current={tab === k ? "page" : undefined}
                  className={`-mb-px border-b-2 pb-3 text-sm font-semibold no-underline ${tab === k ? "border-navy text-navy" : "border-transparent text-slate-500 hover:text-navy"}`}>{l}</Link>))}
            </nav>
            <p className="py-3 text-sm text-slate-600">{tab === "best" ? "Browse jobs that match your skills and preferred categories, ordered by best match."
              : tab === "recent" ? "The newest open jobs on Eco Digital Hub." : "Jobs you’ve saved for later."}</p>
          </div>
          {jobs.length ? jobs.map((j) => <JobTile key={j.id} job={j} canSave />) : (
            <p className="border-t border-slate-200 px-6 py-10 text-center text-sm">
              {tab === "saved" ? "You haven’t saved any jobs yet. Tap the heart on a job to save it." : "No open jobs right now. Check back soon, or "}
              {tab !== "saved" && <Link href="/jobs" className="font-semibold text-brand">search all jobs</Link>}</p>)}
          {jobs.length > 0 && <div className="p-5 text-center"><Link href="/jobs" className="btn-secondary no-underline">Search more jobs</Link></div>}
        </section>
      </div>

      <aside className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center">
          <div className="flex justify-center"><Avatar name={user.fullName} url={u.avatarUrl} size={72} /></div>
          <Link href={`/freelancers/${user.id}`} className="mt-3 block text-lg font-semibold text-navy hover:text-brand">{user.fullName}</Link>
          <p className="text-sm">{f.profile?.title ?? "Add a professional title"}</p>
          {f.profile?.hourlyRate && <p className="mt-1 text-sm font-medium text-navy">{formatMoney(f.profile.hourlyRate, f.profile.rateCurrency)}/hr</p>}
          <div className="mt-4 text-left">
            <div className="flex justify-between text-xs"><span className="font-semibold text-navy">Profile completeness</span><span>{c.pct}%</span></div>
            <div className="mt-1.5 h-2 rounded-full bg-slate-200" role="progressbar" aria-valuenow={c.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
              <div className="h-2 rounded-full bg-brand" style={{ width: `${c.pct}%` }} /></div>
            {c.missing.length > 0 && <p className="mt-2 text-xs">Next: {c.missing[0]}</p>}
          </div>
          <Link href={c.pct < 60 ? "/onboarding/freelancer" : "/dashboard/freelancer/profile"} className="btn-secondary mt-4 w-full border-brand text-brand no-underline">
            {c.pct < 60 ? "Complete your profile" : "Edit profile"}</Link>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="prop-h">
          <h2 id="prop-h" className="text-base">Proposals</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-slate-500">Submitted</dt><dd className="text-xl font-semibold text-navy">{sub.n}</dd></div>
            <div><dt className="text-slate-500">Viewed by client</dt><dd className="text-xl font-semibold text-navy">{viewed.n}</dd></div>
            <div><dt className="text-slate-500">Active contracts</dt><dd className="text-xl font-semibold text-navy">{active.n}</dd></div>
            <div><dt className="text-slate-500">Completed jobs</dt><dd className="text-xl font-semibold text-navy">{done.n}</dd></div>
          </dl>
          <Link href="/dashboard/freelancer/proposals" className="mt-3 inline-block text-sm font-semibold text-brand">My proposals →</Link>
        </section>

        {invites.length > 0 && (
          <section className="rounded-2xl border border-gold bg-gold/10 p-5" aria-labelledby="inv-h">
            <h2 id="inv-h" className="text-base">Invitations to apply</h2>
            <ul className="mt-2 space-y-2 text-sm">{invites.map((i) => <li key={i.id}><Link href={`/jobs/${i.jobId}`} className="font-semibold text-navy">{i.title}</Link><span className="block text-xs text-slate-500">{timeAgo(i.at)}</span></li>)}</ul>
          </section>)}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm" aria-labelledby="earn-h">
          <h2 id="earn-h" className="text-base">Earnings</h2>
          <p className="mt-2">Earnings and balances will appear here once online payments are switched on.</p>
        </section>
      </aside>
    </div>
  );
}
