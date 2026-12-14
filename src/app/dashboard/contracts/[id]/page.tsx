import Link from "next/link";
import { notFound } from "next/navigation";
import { pageUser } from "@/lib/session-guard";
import { contractDetail } from "@/lib/contracts";
import { HttpError } from "@/lib/api";
import { formatMoney } from "@/lib/validators";
import { getT } from "@/i18n/server";
import type { TFn } from "@/i18n/core";
import { Alert, Avatar, StatusBadge, timeAgo } from "@/components/ui";
import { ContractControls, RespondPanel, ReportReviewButton, ReviewForm, ReviewSubmission, SubmitWorkForm } from "@/components/dash/contract-actions";

export const dynamic = "force-dynamic";

const Stars = ({ n, t }: { n: number; t: TFn }) => <span className="text-gold" aria-label={t("home.starsLabel", { n })}>{"★".repeat(n)}<span className="text-slate-300">{"★".repeat(5 - n)}</span></span>;

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const [user, t] = await Promise.all([pageUser(), getT()]);
  let d;
  try { d = await contractDetail((await params).id, user); } catch (e) { if (e instanceof HttpError) notFound(); throw e; }
  const { contract: c, role, client, freelancer, milestones, submissions, reviews, disputes, conversationId, otherReviewed } = d;
  const ongoing = ["active", "submitted_for_review", "revision_requested"].includes(c.status);
  const myReview = reviews.find((r) => r.reviewerId === user.id);
  const theirReview = reviews.find((r) => r.reviewerId !== user.id);
  const other = role === "client" ? freelancer : client;
  const openMilestones = milestones.filter((m) => ["pending", "funded"].includes(m.status));
  const pendingSubmission = submissions.find((s) => s.status === "submitted");
  const approvedHours = submissions.filter((s) => s.status === "approved" && s.hours).reduce((t, s) => t + Number(s.hours), 0);
  const openDispute = disputes.find((x) => ["open", "under_review"].includes(x.status));

  return (
    <div className="space-y-6">
      <nav aria-label={t("common.breadcrumb")} className="text-sm"><Link href="/dashboard/contracts" className="text-brand">{t("contracts.titleClient")}</Link> / {c.title}</nav>
      <div className="card p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h1 className="text-2xl">{c.title}</h1>
            <p className="mt-1 text-sm"><StatusBadge status={c.status === "pending_acceptance" ? "submitted" : c.status} label={t(`labels.contractStatus.${c.status}`)} /> · {t(`labels.paymentType.${c.paymentType}`)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {conversationId && role !== "admin" && <Link href={`/dashboard/messages/${conversationId}`} className="btn-secondary no-underline">{t("contracts.messages")}</Link>}
            {c.jobId && <Link href={`/jobs/${c.jobId}`} className="btn-secondary no-underline">{t("contracts.viewJob")}</Link>}
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
          <div><dt className="text-slate-500">{c.paymentType === "hourly" ? t("contracts.rate") : t("contracts.agreed")}</dt><dd className="font-semibold text-navy">{formatMoney(c.amount, c.currency)}{c.paymentType === "hourly" && t("common.perHour")}</dd></div>
          {c.paymentType === "hourly" && <div><dt className="text-slate-500">{t("contracts.weeklyLimit")}</dt><dd className="font-semibold text-navy">{t("contracts.hours", { n: c.weeklyHourLimit })}</dd></div>}
          {c.paymentType === "hourly" && <div><dt className="text-slate-500">{t("contracts.approvedHours")}</dt><dd className="font-semibold text-navy">{t("contracts.hours", { n: approvedHours })} · {formatMoney(approvedHours * Number(c.amount), c.currency)}</dd></div>}
          <div><dt className="text-slate-500">{t("contracts.startDate")}</dt><dd className="font-semibold text-navy">{c.startDate ?? t("contracts.onAcceptance")}</dd></div>
          <div><dt className="text-slate-500">{t("contracts.deadline")}</dt><dd className="font-semibold text-navy">{c.deadline ?? t("contracts.noDeadline")}</dd></div>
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

      {milestones.length > 0 && (
        <section className="card p-6" aria-labelledby="ms-h"><h2 id="ms-h" className="mb-3 text-lg">{t("contracts.milestones")}</h2>
          <ol className="divide-y divide-slate-100">{milestones.map((m, i) => (
            <li key={m.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm"><span className="font-semibold text-navy">{i + 1}. {m.title}</span>{m.dueDate && ` · ${t("contracts.dueOn", { date: m.dueDate })}`}</span>
              <span className="flex items-center gap-3 text-sm">{formatMoney(m.amount, c.currency)}<StatusBadge status={m.status === "approved" ? "accepted" : m.status} label={t(`labels.milestoneStatus.${m.status}`)} /></span>
            </li>))}</ol></section>)}

      {role === "freelancer" && ["active", "revision_requested"].includes(c.status) && (c.paymentType !== "milestone" || openMilestones.length > 0) &&
        <SubmitWorkForm contractId={c.id} paymentType={c.paymentType} milestones={openMilestones} weeklyHourLimit={c.weeklyHourLimit} />}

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
          {role !== "admin" && !myReview && other && <ReviewForm contractId={c.id} otherName={other.fullName} />}
          {reviews.map((r) => (
            <div key={r.id} className="card p-5 text-sm">
              <p className="font-semibold text-navy">{r.reviewerId === user.id ? t("contracts.yourReview") : t("contracts.theirReview", { name: r.reviewerId === c.clientId ? client?.fullName : freelancer?.fullName })} <Stars n={r.rating} t={t} />{r.hidden && <span className="badge ml-2 bg-red-100 text-red-800">{t("contracts.hidden")}</span>}</p>
              <p className="mt-1 text-xs text-slate-500">{t("contracts.ratingBreakdown", { p: r.professionalism, c: r.communication, q: r.quality, o: r.onTime })}</p>
              {r.comment && <p className="mt-2">{r.comment}</p>}
              {r.revieweeId === user.id && !r.reportedAt && <div className="mt-2"><ReportReviewButton reviewId={r.id} /></div>}
              {r.revieweeId === user.id && r.reportedAt && <p className="mt-2 text-xs text-slate-500">{t("contracts.reported")}</p>}
            </div>))}
          {myReview && !theirReview && !otherReviewed && <p className="text-sm">{t("contracts.waitingReview", { name: other?.fullName })}</p>}
        </section>)}
    </div>
  );
}
