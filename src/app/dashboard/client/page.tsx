import Link from "next/link";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { searchFreelancers } from "@/lib/freelancers";
import { CONTRACT_LABELS, formatMoney, LABELS } from "@/lib/validators";
import { Avatar, StatusBadge, timeAgo } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ClientWorkspace() {
  const user = await pageUser("client");
  const j = schema.jobs;
  const [jobs, contracts, talent] = await Promise.all([
    db.select({ id: j.id, title: j.title, status: j.status, createdAt: j.createdAt, projectType: j.projectType, currency: j.currency, budgetMax: j.budgetMax,
      removed: j.removedByAdmin,
      proposals: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status <> 'withdrawn')`,
      unseen: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status = 'submitted')`,
      shortlisted: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status in ('shortlisted','interviewing'))` })
      .from(j).where(and(eq(j.clientId, user.id), inArray(j.status, ["draft", "open", "paused"]))).orderBy(desc(j.createdAt)).limit(6),
    db.select({ id: schema.contracts.id, title: schema.contracts.title, status: schema.contracts.status, amount: schema.contracts.amount, currency: schema.contracts.currency,
      paymentType: schema.contracts.paymentType, name: schema.users.fullName, avatar: schema.users.avatarUrl })
      .from(schema.contracts).innerJoin(schema.users, eq(schema.users.id, schema.contracts.freelancerId))
      .where(and(eq(schema.contracts.clientId, user.id), inArray(schema.contracts.status, ["pending_acceptance", "active", "submitted_for_review", "revision_requested", "disputed"])))
      .orderBy(desc(schema.contracts.updatedAt)).limit(6),
    searchFreelancers({ page: 1, sort: "relevance" }),
  ]);
  const first = user.fullName.split(" ")[0];

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm text-slate-500">Your workspace</p><h1 className="text-3xl font-semibold">Welcome, {first}</h1></div>
        <Link href="/dashboard/client/jobs/new" className="btn-primary no-underline">+ Post a job</Link>
      </div>

      <section aria-labelledby="posts-h">
        <div className="mb-4 flex items-center justify-between"><h2 id="posts-h" className="text-xl">Your job posts</h2>
          <Link href="/dashboard/client/jobs" className="text-sm font-semibold text-brand">See all job posts</Link></div>
        {jobs.length ? (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{jobs.map((x) => (
            <li key={x.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/dashboard/client/jobs/${x.id}`} className="font-semibold leading-snug text-navy hover:text-brand">{x.title}</Link>
                <StatusBadge status={x.status} label={LABELS.jobStatus[x.status]} />
              </div>
              <p className="mt-1 text-xs text-slate-500">{x.status === "draft" ? "Draft saved" : "Posted"} {timeAgo(x.createdAt)} · {LABELS.projectType[x.projectType]} · up to {formatMoney(x.budgetMax, x.currency)}</p>
              {x.removed && <p className="mt-2 text-xs font-semibold text-red-700">Removed by an administrator</p>}
              {x.status === "draft" ? (
                <Link href={`/dashboard/client/jobs/${x.id}/edit`} className="btn-secondary mt-auto self-start no-underline">Fill in draft</Link>
              ) : (<>
                <dl className="my-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-canvas p-2"><dt className="text-xs text-slate-500">Proposals</dt><dd className="text-lg font-semibold text-navy">{x.proposals}</dd></div>
                  <div className="rounded-lg bg-canvas p-2"><dt className="text-xs text-slate-500">New</dt><dd className="text-lg font-semibold text-navy">{x.unseen}</dd></div>
                  <div className="rounded-lg bg-canvas p-2"><dt className="text-xs text-slate-500">Shortlisted</dt><dd className="text-lg font-semibold text-navy">{x.shortlisted}</dd></div>
                </dl>
                <Link href={`/dashboard/client/jobs/${x.id}`} className="btn-secondary mt-auto border-brand text-brand no-underline">Review proposals</Link>
              </>)}
            </li>))}</ul>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="text-lg font-semibold text-navy">No job posts yet</p>
            <p className="mt-1 max-w-md text-sm">Post a job to the marketplace and let talent come to you. It takes about five minutes.</p>
            <Link href="/dashboard/client/jobs/new" className="btn-primary mt-5 no-underline">Post a job</Link>
          </div>)}
      </section>

      <section aria-labelledby="ct-h">
        <div className="mb-4 flex items-center justify-between"><h2 id="ct-h" className="text-xl">Active contracts</h2>
          <Link href="/dashboard/contracts" className="text-sm font-semibold text-brand">All contracts</Link></div>
        {contracts.length ? (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">{contracts.map((c) => (
            <li key={c.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3"><Avatar name={c.name} url={c.avatar} />
                <div><Link href={`/dashboard/contracts/${c.id}`} className="font-semibold text-navy hover:text-brand">{c.title}</Link>
                  <p className="text-sm">{c.name} · {CONTRACT_LABELS.paymentType[c.paymentType]} · {formatMoney(c.amount, c.currency)}{c.paymentType === "hourly" && "/hr"}</p></div></div>
              <StatusBadge status={c.status === "pending_acceptance" ? "submitted" : c.status} label={CONTRACT_LABELS.status[c.status]} />
            </li>))}</ul>
        ) : <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm">No active contracts. Hire from your job posts and contracts will show up here.</p>}
      </section>

      {talent.items.length > 0 && (
        <section aria-labelledby="tal-h">
          <div className="mb-4 flex items-center justify-between"><h2 id="tal-h" className="text-xl">Talent on Eco Digital Hub</h2>
            <Link href="/freelancers" className="text-sm font-semibold text-brand">Search talent</Link></div>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{talent.items.slice(0, 4).map((t) => (
            <li key={t.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-3"><Avatar name={t.fullName} url={t.avatarUrl} size={48} />
                <div className="min-w-0"><Link href={`/freelancers/${t.id}`} className="block truncate font-semibold text-navy hover:text-brand">{t.fullName}</Link>
                  <p className="truncate text-xs">{t.country}</p></div></div>
              <p className="mt-3 line-clamp-2 text-sm font-medium text-navy">{t.title}</p>
              <p className="mt-2 text-sm">{t.hourlyRate ? `${formatMoney(t.hourlyRate, t.rateCurrency)}/hr` : "Rate on request"}{t.rating && <> · <span className="text-gold">★</span> {t.rating}</>}</p>
            </li>))}</ul>
        </section>)}
    </div>
  );
}
