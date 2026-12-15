import Link from "next/link";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { searchFreelancers } from "@/lib/freelancers";
import { formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { paymentHistory, totals, monthly } from "@/lib/payments/history";
import { MoneySummary } from "@/components/dash/money-summary";
import { Avatar, StatusBadge, timeAgo } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ClientWorkspace() {
  const [user, t, locale] = await Promise.all([pageUser("client"), getT(), getLocale()]);
  const pay = await paymentHistory(user, "client");
  const m = monthly(pay, "client");
  const sum = totals(pay)[m.currency];
  const j = schema.jobs;
  const [jobs, contracts, talent] = await Promise.all([
    db.select({ id: j.id, title: j.title, status: j.status, createdAt: j.createdAt, projectType: j.projectType, currency: j.currency, budgetMax: j.budgetMax,
      removed: j.removedByAdmin,
      proposals: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status <> 'withdrawn')`,
      unseen: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status = 'submitted')`,
      shortlisted: sql<number>`(select count(*)::int from proposals p where p.job_id = "jobs"."id" and p.status in ('shortlisted','interviewing'))`,
      views: sql<number>`(select coalesce(sum(v.views),0)::int from entity_views v where v.entity_type = 'job' and v.entity_id = "jobs"."id")` })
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
        <div><p className="text-sm text-slate-500">{t("workspace.label")}</p><h1 className="text-3xl font-semibold">{t("workspace.welcome", { name: first })}</h1></div>
        <Link href="/dashboard/client/jobs/new" className="btn-primary no-underline">{t("workspace.postJob")}</Link>
      </div>

      <section aria-labelledby="posts-h">
        <div className="mb-4 flex items-center justify-between"><h2 id="posts-h" className="text-xl">{t("workspace.yourPosts")}</h2>
          <Link href="/dashboard/client/jobs" className="text-sm font-semibold text-brand">{t("workspace.seeAllPosts")}</Link></div>
        {jobs.length ? (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{jobs.map((x) => (
            <li key={x.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/dashboard/client/jobs/${x.id}`} className="font-semibold leading-snug text-navy hover:text-brand">{x.title}</Link>
                <StatusBadge status={x.status} label={t(`labels.jobStatus.${x.status}`)} />
              </div>
              <p className="mt-1 text-xs text-slate-500">{t(x.status === "draft" ? "workspace.draftSaved" : "workspace.posted", { ago: timeAgo(x.createdAt, t) })} · {t(`labels.projectType.${x.projectType}`)} · {t("workspace.upTo", { amount: formatMoney(x.budgetMax, x.currency) })}</p>
              {x.removed && <p className="mt-2 text-xs font-semibold text-red-700">{t("workspace.removed")}</p>}
              {x.status === "draft" ? (
                <Link href={`/dashboard/client/jobs/${x.id}/edit`} className="btn-secondary mt-auto self-start no-underline">{t("workspace.fillDraft")}</Link>
              ) : (<>
                <dl className="my-4 grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg bg-canvas p-2"><dt className="text-xs text-slate-500">{t("views.short")}</dt><dd className="text-lg font-semibold text-navy">{x.views}</dd></div>
                  <div className="rounded-lg bg-canvas p-2"><dt className="text-xs text-slate-500">{t("workspace.proposals")}</dt><dd className="text-lg font-semibold text-navy">{x.proposals}</dd></div>
                  <div className="rounded-lg bg-canvas p-2"><dt className="text-xs text-slate-500">{t("workspace.new")}</dt><dd className="text-lg font-semibold text-navy">{x.unseen}</dd></div>
                  <div className="rounded-lg bg-canvas p-2"><dt className="text-xs text-slate-500">{t("workspace.shortlisted")}</dt><dd className="text-lg font-semibold text-navy">{x.shortlisted}</dd></div>
                </dl>
                <Link href={`/dashboard/client/jobs/${x.id}`} className="btn-secondary mt-auto border-brand text-brand no-underline">{t("workspace.reviewProposals")}</Link>
              </>)}
            </li>))}</ul>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="text-lg font-semibold text-navy">{t("workspace.noPosts")}</p>
            <p className="mt-1 max-w-md text-sm">{t("workspace.noPostsBody")}</p>
            <Link href="/dashboard/client/jobs/new" className="btn-primary mt-5 no-underline">{t("dashNav.postJob")}</Link>
          </div>)}
      </section>

      {pay.length > 0 && <div className="max-w-md"><MoneySummary title={t("money.spent")} total={formatMoney(sum?.paid ?? 0, m.currency)}
        waiting={sum?.waiting ? formatMoney(sum.waiting, m.currency) : null} months={m.months} currency={m.currency} locale={locale} t={t} empty="" /></div>}

      <section aria-labelledby="ct-h">
        <div className="mb-4 flex items-center justify-between"><h2 id="ct-h" className="text-xl">{t("workspace.activeContracts")}</h2>
          <Link href="/dashboard/contracts" className="text-sm font-semibold text-brand">{t("workspace.allContracts")}</Link></div>
        {contracts.length ? (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">{contracts.map((c) => (
            <li key={c.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3"><Avatar name={c.name} url={c.avatar} />
                <div><Link href={`/dashboard/contracts/${c.id}`} className="font-semibold text-navy hover:text-brand">{c.title}</Link>
                  <p className="text-sm">{c.name} · {t(`labels.paymentType.${c.paymentType}`)} · {formatMoney(c.amount, c.currency)}{c.paymentType === "hourly" && t("common.perHour")}</p></div></div>
              <StatusBadge status={c.status === "pending_acceptance" ? "submitted" : c.status} label={t(`labels.contractStatus.${c.status}`)} />
            </li>))}</ul>
        ) : <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm">{t("workspace.noContracts")}</p>}
      </section>

      {talent.items.length > 0 && (
        <section aria-labelledby="tal-h">
          <div className="mb-4 flex items-center justify-between"><h2 id="tal-h" className="text-xl">{t("workspace.talent")}</h2>
            <Link href="/freelancers" className="text-sm font-semibold text-brand">{t("workspace.searchTalent")}</Link></div>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{talent.items.slice(0, 4).map((tl) => (
            <li key={tl.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-3"><Avatar name={tl.fullName} url={tl.avatarUrl} size={48} />
                <div className="min-w-0"><Link href={`/freelancers/${tl.id}`} className="block truncate font-semibold text-navy hover:text-brand">{tl.fullName}</Link>
                  <p className="truncate text-xs">{tl.country}</p></div></div>
              <p className="mt-3 line-clamp-2 text-sm font-medium text-navy">{tl.title}</p>
              <p className="mt-2 text-sm">{tl.hourlyRate ? `${formatMoney(tl.hourlyRate, tl.rateCurrency)}${t("common.perHour")}` : t("workspace.rateOnRequest")}{tl.rating && <> · <span className="text-gold">★</span> {tl.rating}</>}</p>
            </li>))}</ul>
        </section>)}
    </div>
  );
}
