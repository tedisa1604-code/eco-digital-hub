import Link from "next/link";
import { notFound } from "next/navigation";
import { pageUser } from "@/lib/session-guard";
import { contractDetail } from "@/lib/contracts";
import { HttpError } from "@/lib/api";
import { formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { formatDate, formatYear } from "@/i18n/dates";
import { diaryFor, runningTimer, todayEAT, DIARY_STATUSES } from "@/lib/time";
import { WorkDiary } from "@/components/dash/work-diary";
import type { TFn } from "@/i18n/core";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { chapaEnabled, chapaTestMode } from "@/lib/payments/chapa";
import { confirmPayment, payableItems } from "@/lib/payments/service";
import { activeAccounts } from "@/lib/payments/manual";
import { ManualPay } from "@/components/dash/manual-pay";
import { Alert, Avatar, StatusBadge, timeAgo } from "@/components/ui";
import { PayButton, ContractControls, RespondPanel, ReportReviewButton, ReviewForm, ReviewSubmission, SubmitWorkForm, ReplyToReview } from "@/components/dash/contract-actions";

export const dynamic = "force-dynamic";

const Stars = ({ n, t }: { n: number; t: TFn }) => <span className="text-gold" aria-label={t("home.starsLabel", { n })}>{"★".repeat(n)}<span className="text-slate-300">{"★".repeat(5 - n)}</span></span>;

export default async function ContractPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ payment?: string; submitted?: string }> }) {
  const [user, t, locale, sp] = await Promise.all([pageUser(), getT(), getLocale(), searchParams]);
  const contractId = (await params).id;
  // Back from Chapa: check the result with Chapa before showing anything (and before loading the contract, so a funded milestone shows as funded).
  let paymentResult: string | null = null;
  if (sp.payment && /^edh-[A-Za-z0-9_-]{6,40}$/.test(sp.payment)) {
    const [p] = await db.select({ contractId: schema.payments.contractId }).from(schema.payments).where(eq(schema.payments.providerRef, sp.payment));
    if (p?.contractId === contractId) paymentResult = await confirmPayment(sp.payment).catch(() => "pending");
  }
  let d;
  try { d = await contractDetail(contractId, user); } catch (e) { if (e instanceof HttpError) notFound(); throw e; }
  const { contract: c, role, client, freelancer, milestones, submissions, reviews, disputes, conversationId, otherReviewed, sealedUntil } = d;
  const ongoing = ["active", "submitted_for_review", "revision_requested"].includes(c.status);
  const myReview = reviews.find((r) => r.reviewerId === user.id);
  const theirReview = reviews.find((r) => r.reviewerId !== user.id);
  const other = role === "client" ? freelancer : client;
  const openMilestones = milestones.filter((m) => ["pending", "funded"].includes(m.status));
  const pendingSubmission = submissions.find((s) => s.status === "submitted");
  const approvedHours = submissions.filter((s) => s.status === "approved" && s.hours).reduce((t, s) => t + Number(s.hours), 0);
  const openDispute = disputes.find((x) => ["open", "under_review"].includes(x.status));
  const diary = c.paymentType === "hourly" ? await diaryFor(c.id) : null;
  const timer = diary && role === "freelancer" ? await runningTimer(c.id, user.id) : null;
  const diaryDates = Object.fromEntries((diary?.weeks ?? []).flatMap((w) => [w.start, w.end, ...w.entries.map((e) => e.workDate)]).map((d) => [d, formatDate(d, locale)]));
  // Agency contract: which agency, and which team member is doing the work.
  const [agencyInfo] = c.agencyId ? await db.select({ id: schema.agencies.id, name: schema.agencies.name }).from(schema.agencies).where(eq(schema.agencies.id, c.agencyId)) : [];
  const [assignee] = c.assignedTo ? await db.select({ id: schema.users.id, name: schema.users.fullName }).from(schema.users).where(eq(schema.users.id, c.assignedTo)) : [];
  const allPayments = await db.select({ p: schema.payments, provider: schema.paymentAccounts.provider }).from(schema.payments)
    .leftJoin(schema.paymentAccounts, eq(schema.paymentAccounts.id, schema.payments.paymentAccountId))
    .where(eq(schema.payments.contractId, c.id)).orderBy(desc(schema.payments.createdAt));
  const payments = allPayments.filter((x) => ["completed", "refunded"].includes(x.p.status)).map((x) => ({ ...x.p, via: x.p.provider === "manual" ? x.provider ?? "" : "Chapa" }));
  const awaiting = allPayments.filter((x) => x.p.provider === "manual" && x.p.status === "pending");
  const rejected = role === "client" ? allPayments.filter((x) => x.p.provider === "manual" && x.p.status === "failed").slice(0, 3) : [];
  const toPay = role === "client" && !openDispute ? await payableItems(c.id) : [];
  const payOn = chapaEnabled();
  const accounts = await activeAccounts(c.currency);
  const anyMethod = payOn || accounts.length > 0;
  const itemTitle = (mid: string | null) => (mid ? milestones.find((m) => m.id === mid)?.title : c.title) ?? c.title;

  return (
    <div className="space-y-6">
      <nav aria-label={t("common.breadcrumb")} className="text-sm"><Link href="/dashboard/contracts" className="text-brand underline underline-offset-2">{t("contracts.titleClient")}</Link> / {c.title}</nav>
      <div className="card p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h1 className="text-2xl">{c.title}</h1>
            <p className="mt-1 text-sm"><StatusBadge status={c.status === "pending_acceptance" ? "submitted" : c.status} label={t(`labels.contractStatus.${c.status}`)} /> · {t(`labels.paymentType.${c.paymentType}`)}</p>
            {agencyInfo && <p className="mt-2 text-sm">{t("agency.contractVia")} <Link href={`/agencies/${agencyInfo.id}`} className="font-semibold text-brand">{agencyInfo.name}</Link>
              {" · "}{assignee ? <>{t("agency.workedOnBy")} <Link href={`/freelancers/${assignee.id}`} className="font-semibold text-navy">{assignee.name}</Link></> : t("agency.notAssignedYet")}
              {role === "freelancer" && <> · <Link href="/dashboard/agency" className="text-brand underline underline-offset-2">{t("agency.manageAssignment")}</Link></>}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {conversationId && role !== "admin" && <Link href={`/dashboard/messages/${conversationId}`} className="btn-secondary no-underline">{t("contracts.messages")}</Link>}
            {c.jobId && <Link href={`/jobs/${c.jobId}`} className="btn-secondary no-underline">{t("contracts.viewJob")}</Link>}
            {c.serviceId && <Link href={`/services/${c.serviceId}`} className="btn-secondary no-underline">{t("services.view")}</Link>}
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
          <div><dt className="text-slate-500">{c.paymentType === "hourly" ? t("contracts.rate") : t("contracts.agreed")}</dt><dd className="font-semibold text-navy">{formatMoney(c.amount, c.currency)}{c.paymentType === "hourly" && t("common.perHour")}</dd></div>
          {c.paymentType === "hourly" && <div><dt className="text-slate-500">{t("contracts.weeklyLimit")}</dt><dd className="font-semibold text-navy">{t("contracts.hours", { n: c.weeklyHourLimit })}</dd></div>}
          {c.paymentType === "hourly" && <div><dt className="text-slate-500">{t("contracts.approvedHours")}</dt><dd className="font-semibold text-navy">{t("contracts.hours", { n: approvedHours })} · {formatMoney(approvedHours * Number(c.amount), c.currency)}</dd></div>}
          <div><dt className="text-slate-500">{t("contracts.startDate")}</dt><dd className="font-semibold text-navy">{c.startDate ? formatDate(c.startDate, locale) : t("contracts.onAcceptance")}</dd></div>
          <div><dt className="text-slate-500">{t("contracts.deadline")}</dt><dd className="font-semibold text-navy">{c.deadline ? formatDate(c.deadline, locale) : t("contracts.noDeadline")}</dd></div>
          {c.revisions != null && <div><dt className="text-slate-500">{t("services.revisionsLabel")}</dt><dd className="font-semibold text-navy">{c.revisions}</dd></div>}
        </dl>
        <div className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
          {([["client", client], ["freelancer", freelancer]] as const).map(([label, p]) => p && (
            <div key={label} className="flex items-center gap-3"><Avatar name={p.fullName} url={p.avatarUrl} />
              <div><p className="text-xs text-slate-500">{t(`contracts.${label}`)}</p>
                {label === "freelancer" ? <Link href={`/freelancers/${p.id}`} className="font-semibold text-navy">{p.fullName}</Link> : <p className="font-semibold text-navy">{p.fullName}</p>}</div></div>))}
        </div>
        {c.description && <><h2 className="mt-6 text-base">{t("contracts.scope")}</h2><p className="mt-1 whitespace-pre-line text-sm">{c.description}</p></>}
        {c.deliverables && <><h2 className="mt-4 text-base">{t("contracts.deliverables")}</h2><p className="mt-1 whitespace-pre-line text-sm">{c.deliverables}</p></>}
        {c.terms && <><h2 className="mt-4 text-base">{t("contracts.terms")}</h2><p className="mt-1 whitespace-pre-line text-sm">{c.terms}</p></>}
        {c.status === "cancelled" && c.cancelReason && <div className="mt-4"><Alert kind="warning">{t("contracts.cancelled", { reason: c.cancelReason })}</Alert></div>}
      </div>

      {openDispute && <Alert kind="warning">{t("contracts.disputeOpen", { status: t(`labels.disputeStatus.${openDispute.status}`), reason: openDispute.reason })}</Alert>}
      {disputes.filter((x) => x.resolution && !["open", "under_review"].includes(x.status)).map((x) => <Alert key={x.id} kind="info">{t("contracts.disputeResult", { status: t(`labels.disputeStatus.${x.status}`), resolution: x.resolution })}</Alert>)}

      {c.status === "pending_acceptance" && role === "freelancer" && <RespondPanel contractId={c.id} />}
      {c.status === "pending_acceptance" && role === "client" && <Alert kind="info">{t("contracts.waitingAccept", { name: freelancer?.fullName })}</Alert>}

      {paymentResult === "completed" && <Alert kind="success">{t("payments.confirmed")}</Alert>}
      {paymentResult === "pending" && <Alert kind="info">{t("payments.pending")}</Alert>}
      {paymentResult === "failed" && <Alert kind="error">{t("payments.failed")}</Alert>}

      {c.paymentType !== "hourly" && (role !== "client" || ["active", "submitted_for_review", "revision_requested", "completed"].includes(c.status)) && (
        <section className="card p-6" aria-labelledby="pay-h">
          <h2 id="pay-h" className="text-lg">{t("payments.title")}</h2>
          {sp.submitted && role === "client" && <div className="mt-3"><Alert kind="success">{t("manualPay.submitted")}</Alert></div>}
          {!anyMethod ? <p className="mt-2 text-sm">{t("payments.notLive")}</p> : <>
            <p className="mt-2 text-sm">{t(role === "client" ? "payments.clientIntroAny" : "payments.freelancerIntro")}</p>
            {payOn && chapaTestMode() && <p className="mt-2"><span className="badge bg-gold/20 text-navy">{t("payments.testMode")}</span></p>}
            {payOn && toPay.length > 0 && <ul className="mt-3 divide-y divide-slate-100">{toPay.map((i) => (
              <li key={i.milestoneId ?? "all"} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm"><span className="font-semibold text-navy">{i.title}</span> · {formatMoney(i.quote.total, c.currency)}
                  {Number(i.quote.clientFee) > 0 && <span className="block text-xs text-slate-500">{t("payments.feeBreakdown", { amount: formatMoney(i.amount, c.currency), pct: i.quote.clientPct, fee: formatMoney(i.quote.clientFee, c.currency) })}</span>}</span>
                <PayButton contractId={c.id} milestoneId={i.milestoneId} label={t("payments.payWithChapa", { amount: formatMoney(i.quote.total, c.currency) })} />
              </li>))}</ul>}
            {accounts.length > 0 && toPay.length > 0 && <ManualPay contractId={c.id}
              items={toPay.map((i) => ({ milestoneId: i.milestoneId, title: i.title, amountLabel: formatMoney(i.quote.total, c.currency),
                breakdown: Number(i.quote.clientFee) > 0 ? t("payments.feeBreakdown", { amount: formatMoney(i.amount, c.currency), pct: i.quote.clientPct, fee: formatMoney(i.quote.clientFee, c.currency) }) : null }))}
              accounts={accounts.map((a) => ({ id: a.id, provider: a.provider, kind: a.kind, accountName: a.accountName, accountNumber: a.accountNumber, instructions: a.instructions, hasLogo: !!a.logoKey }))} />}
          </>}
          {awaiting.length > 0 && <>
            <h3 className="mt-4 text-sm font-semibold text-navy">{t("manualPay.awaitingTitle")}</h3>
            <ul className="mt-2 space-y-1 text-sm">{awaiting.map(({ p, provider }) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2"><span>{itemTitle(p.milestoneId)} · {formatMoney(p.amount, p.currency)} · {provider}</span>
                <span className="flex items-center gap-2"><StatusBadge status="submitted" label={t("manualPay.awaiting")} />
                  {role === "client" && <a href={`/api/payments/${p.id}/proof`} target="_blank" rel="noopener" className="text-xs text-brand">{t("manualPay.viewReceipt")}</a>}</span></li>))}</ul>
          </>}
          {rejected.map(({ p }) => <div key={p.id} className="mt-3"><Alert kind="warning">{t("manualPay.rejected", { title: itemTitle(p.milestoneId), reason: p.reviewNote ?? "" })}</Alert></div>)}
          {payments.length > 0 && <>
            <h3 className="mt-4 text-sm font-semibold text-navy">{t("payments.history")}</h3>
            <ul className="mt-2 space-y-1 text-sm">{payments.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2"><span>{itemTitle(p.milestoneId)} · {formatMoney(p.amount, p.currency)}</span>
                <span className="text-slate-500">{t("payments.paidOn", { date: formatDate(p.verifiedAt ?? p.createdAt, locale) })} · {p.via}</span></li>))}</ul>
          </>}
          <p className="mt-4 text-xs text-slate-500">{t("payments.payoutNote")}</p>
        </section>)}

      {milestones.length > 0 && (
        <section className="card p-6" aria-labelledby="ms-h"><h2 id="ms-h" className="mb-3 text-lg">{t("contracts.milestones")}</h2>
          <ol className="divide-y divide-slate-100">{milestones.map((m, i) => (
            <li key={m.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm"><span className="font-semibold text-navy">{i + 1}. {m.title}</span>{m.dueDate && ` · ${t("contracts.dueOn", { date: formatDate(m.dueDate, locale) })}`}</span>
              <span className="flex items-center gap-3 text-sm">{formatMoney(m.amount, c.currency)}<StatusBadge status={m.status === "approved" ? "accepted" : m.status} label={t(`labels.milestoneStatus.${m.status}`)} /></span>
            </li>))}</ol></section>)}

      {diary && <WorkDiary contractId={c.id} weeks={JSON.parse(JSON.stringify(diary.weeks))} canEdit={role === "freelancer" && DIARY_STATUSES.includes(c.status)}
        weeklyHourLimit={c.weeklyHourLimit} timer={timer ? { startedAt: timer.startedAt.toISOString(), memo: timer.memo } : null} today={todayEAT()} dates={diaryDates} />}

      {role === "freelancer" && ["active", "revision_requested"].includes(c.status) && (c.paymentType !== "milestone" || openMilestones.length > 0) &&
        <SubmitWorkForm contractId={c.id} paymentType={c.paymentType} milestones={openMilestones} weeklyHourLimit={c.weeklyHourLimit} unsentMinutes={diary?.unsentMinutes ?? 0} />}

      <section className="card p-6" aria-labelledby="ws-h">
        <h2 id="ws-h" className="mb-3 text-lg">{t("contracts.submissions")}</h2>
        {submissions.length ? <ul className="space-y-4">{submissions.map((s) => (
          <li key={s.id} className="rounded-lg border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-navy">{s.milestoneId ? milestones.find((m) => m.id === s.milestoneId)?.title : s.hours ? t("contracts.hoursLabel", { n: Number(s.hours) }) : t("contracts.submissionDefault")}</span>
              <span className="flex items-center gap-2"><StatusBadge status={s.status === "approved" ? "accepted" : s.status === "submitted" ? "submitted" : "paused"} label={t(`labels.submissionStatus.${s.status}`)} /> {timeAgo(s.createdAt, t)}</span>
            </div>
            <p className="mt-2 whitespace-pre-line text-sm">{s.message}</p>
            {s.hasFile && <a href={`/api/files/submission/${s.id}`} className="mt-2 inline-block text-sm text-brand">📎 {s.fileName}</a>}
            {s.clientFeedback && <p className="mt-2 rounded bg-canvas p-2 text-sm"><strong className="text-navy">{t("contracts.clientFeedback")}</strong> {s.clientFeedback}</p>}
            {role === "client" && s.status === "submitted" && c.status === "submitted_for_review" && <div className="mt-3"><ReviewSubmission contractId={c.id} submissionId={s.id} /></div>}
          </li>))}</ul> : <p className="text-sm">{t("contracts.noSubmissions")}</p>}
      </section>

      {role !== "admin" && <ContractControls contractId={c.id}
        canComplete={role === "client" && ["active", "revision_requested"].includes(c.status) && !pendingSubmission}
        canCancel={c.status === "pending_acceptance" ? role === "client" : ongoing}
        canDispute={ongoing} isPendingOffer={c.status === "pending_acceptance"} />}

      {c.status === "completed" && (
        <section className="space-y-4" aria-label={t("contracts.reviewsLabel")}>
          {role !== "admin" && !myReview && other && (payments.length > 0
            ? <ReviewForm contractId={c.id} otherName={other.fullName} sealed={otherReviewed} />
            : <Alert kind="info">{t("contracts.reviewNeedsPayment")}</Alert>)}
          {reviews.map((r) => (
            <div key={r.id} className="card p-5 text-sm">
              <p className="font-semibold text-navy">{r.reviewerId === user.id ? t("contracts.yourReview") : t("contracts.theirReview", { name: r.reviewerId === c.clientId ? client?.fullName : freelancer?.fullName })} <Stars n={r.rating} t={t} />{r.hidden && <span className="badge ms-2 bg-red-100 text-red-800">{t("contracts.hidden")}</span>}</p>
              <p className="mt-1 text-xs text-slate-500">{t("contracts.ratingBreakdown", { p: r.professionalism, c: r.communication, q: r.quality, o: r.onTime })}</p>
              {r.comment && <p className="mt-2">{r.comment}</p>}
              {role === "admin" && r.privateScore != null && <p className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-700">{t("reviewsPrivate.adminLine", { n: r.privateScore })}{r.privateNote ? ` · ${r.privateNote}` : ""}</p>}
              {r.reviewerId === user.id && r.privateScore != null && <p className="mt-2 text-xs text-slate-600">{t("reviewsPrivate.yours", { n: r.privateScore })}</p>}
              {r.reply && <p className="mt-2 border-s-2 border-brand-light ps-3 text-slate-700"><span className="font-semibold text-navy">{t("reviewsPage.replyLabel")}</span> {r.reply}</p>}
              {r.revieweeId === user.id && !r.reply && !r.hidden && <div className="mt-3"><ReplyToReview reviewId={r.id} /></div>}
              {r.revieweeId === user.id && !r.reportedAt && <div className="mt-2"><ReportReviewButton reviewId={r.id} /></div>}
              {r.revieweeId === user.id && r.reportedAt && <p className="mt-2 text-xs text-slate-500">{t("contracts.reported")}</p>}
            </div>))}
          {myReview && !theirReview && !otherReviewed && <p className="text-sm">{t("contracts.waitingReview", { name: other?.fullName })}</p>}
          {role !== "admin" && !myReview && otherReviewed && !theirReview && <Alert kind="info">{t("reviewsPage.sealedContract", { name: other?.fullName ?? "", date: sealedUntil ? formatDate(sealedUntil, locale) : "" })}</Alert>}
        </section>)}
    </div>
  );
}
