"use client";
import { useState, type ReactNode } from "react";
import { DateInput } from "@/components/date-input";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
import { useT } from "@/i18n/client";

function useAction() {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const run = async (fn: () => Promise<unknown>, reload = true) => {
    setBusy(true); setError(null); setFields({});
    try { await fn(); if (reload) location.reload(); }
    catch (e) { if (e instanceof ApiError) { setError(e.message); setFields(e.fields ?? {}); } else setError(t("common.networkError")); setBusy(false); }
  };
  return { busy, error, fields, run };
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="card space-y-4 p-6"><h2 className="text-lg">{title}</h2>{children}</section>;
}

/* ---------- Hire form (client) ---------- */
export function HireForm({ proposalId, currency, defaultAmount, defaultTitle, jobType }: {
  proposalId: string; currency: string; defaultAmount: string; defaultTitle: string; jobType: "fixed" | "hourly";
}) {
  const { t } = useT();
  const a = useAction();
  const [type, setType] = useState<"fixed" | "hourly" | "milestone">(jobType);
  const [ms, setMs] = useState([{ title: "", amount: "", dueDate: "" }]);
  const e = (k: string) => a.fields[k]?.[0];
  return (
    <form className="card space-y-5 p-6" noValidate onSubmit={(ev) => {
      ev.preventDefault(); const f = new FormData(ev.currentTarget);
      a.run(async () => {
        const r = await api<{ contract: { id: string } }>(`/api/proposals/${proposalId}/hire`, { body: {
          title: f.get("title"), description: f.get("description") || undefined, paymentType: type, amount: f.get("amount"),
          weeklyHourLimit: type === "hourly" ? f.get("weeklyHourLimit") : undefined, startDate: f.get("startDate"), deadline: f.get("deadline"),
          deliverables: f.get("deliverables") || undefined, terms: f.get("terms") || undefined,
          milestones: type === "milestone" ? ms.filter((m) => m.title || m.amount) : [],
        } });
        location.href = `/dashboard/contracts/${r.contract.id}`;
      }, false);
    }}>
      {a.error && <Alert>{a.error}</Alert>}
      <Field label={t("hire.contractTitle")} htmlFor="title" error={e("title")} required><input id="title" name="title" defaultValue={defaultTitle} className="input" required /></Field>
      <fieldset><legend className="label">{t("hire.paymentType")}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {([["fixed", t("hire.fixedTitle"), t("hire.fixedBody")], ["milestone", t("hire.milestoneTitle"), t("hire.milestoneBody")], ["hourly", t("hire.hourlyTitle"), t("hire.hourlyBody")]] as const).map(([v, ttl, d]) => (
            <label key={v} className={`card cursor-pointer p-3 text-sm ${type === v ? "border-brand ring-2 ring-brand/30" : ""}`}>
              <input type="radio" name="ptype" value={v} checked={type === v} onChange={() => setType(v)} className="sr-only" />
              <span className="block font-semibold text-navy">{ttl}</span><span>{d}</span></label>))}
        </div></fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={type === "hourly" ? t("hire.hourlyRate", { currency }) : t("hire.totalAmount", { currency })} htmlFor="amount" error={e("amount")} required>
          <input id="amount" name="amount" type="number" min="1" step="0.01" defaultValue={defaultAmount} className="input" required /></Field>
        {type === "hourly" && <Field label={t("hire.weeklyLimit")} htmlFor="weeklyHourLimit" error={e("weeklyHourLimit")} required>
          <input id="weeklyHourLimit" name="weeklyHourLimit" type="number" min="1" max="80" defaultValue="20" className="input" /></Field>}
      </div>
      {type === "milestone" && (
        <fieldset><legend className="label">{t("hire.milestones")}</legend>
          {e("milestones") && <p className="field-error mb-2">{e("milestones")}</p>}
          <div className="space-y-2">{ms.map((m, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_140px_160px_auto]">
              <input aria-label={t("hire.milestoneN", { n: i + 1 })} placeholder={t("hire.milestonePlaceholder")} value={m.title} className="input" onChange={(ev) => setMs(ms.map((x, j) => j === i ? { ...x, title: ev.target.value } : x))} />
              <input aria-label={t("hire.milestoneAmount", { n: i + 1 })} type="number" min="1" step="0.01" placeholder={t("hire.amount")} value={m.amount} className="input" onChange={(ev) => setMs(ms.map((x, j) => j === i ? { ...x, amount: ev.target.value } : x))} />
              <span><DateInput aria-label={t("hire.milestoneDue", { n: i + 1 })} value={m.dueDate} onValueChange={(val) => setMs(ms.map((x, j) => j === i ? { ...x, dueDate: val } : x))} /></span>
              <button type="button" className="btn-secondary" disabled={ms.length === 1} onClick={() => setMs(ms.filter((_, j) => j !== i))}>{t("common.remove")}</button>
            </div>))}
            {ms.length < 20 && <button type="button" className="btn-secondary" onClick={() => setMs([...ms, { title: "", amount: "", dueDate: "" }])}>{t("hire.addMilestone")}</button>}
            <p className="text-xs text-slate-500">{t("hire.milestonesSum")}</p>
          </div></fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("hire.startDate")} htmlFor="startDate"><DateInput id="startDate" name="startDate" /></Field>
        <Field label={t("hire.deadline")} htmlFor="deadline" error={e("deadline")}><DateInput id="deadline" name="deadline" /></Field>
      </div>
      <Field label={t("hire.scope")} htmlFor="description" hint={t("hire.scopeHint")}><textarea id="description" name="description" rows={4} className="input" /></Field>
      <Field label={t("hire.deliverables")} htmlFor="deliverables"><textarea id="deliverables" name="deliverables" rows={3} className="input" placeholder={t("hire.deliverablesPlaceholder")} /></Field>
      <Field label={t("hire.terms")} htmlFor="terms"><textarea id="terms" name="terms" rows={3} className="input" placeholder={t("hire.termsPlaceholder")} /></Field>
      <Alert kind="info">{t("hire.info")}</Alert>
      <button className="btn-primary" disabled={a.busy}>{a.busy ? t("hire.sending") : t("hire.send")}</button>
    </form>
  );
}

/* ---------- Freelancer: accept / decline ---------- */
export function RespondPanel({ contractId }: { contractId: string }) {
  const { t } = useT();
  const a = useAction();
  return (
    <Panel title={t("contracts.offerTitle")}>
      {a.error && <Alert>{a.error}</Alert>}
      <p className="text-sm">{t("contracts.offerBody")}</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={a.busy} onClick={() => a.run(() => api(`/api/contracts/${contractId}/respond`, { body: { accept: true } }))}>{t("contracts.accept")}</button>
        <button className="btn-danger" disabled={a.busy} onClick={() => { const reason = prompt(t("contracts.declineReason")); if (reason !== null) a.run(() => api(`/api/contracts/${contractId}/respond`, { body: { accept: false, reason: reason || undefined } })); }}>{t("contracts.decline")}</button>
      </div>
    </Panel>
  );
}

/* ---------- Freelancer: submit work ---------- */
export function SubmitWorkForm({ contractId, paymentType, milestones, weeklyHourLimit, unsentMinutes = 0 }: {
  contractId: string; paymentType: string; milestones: { id: string; title: string }[]; weeklyHourLimit: number | null; unsentMinutes?: number;
}) {
  const { t } = useT();
  const a = useAction();
  return (
    <Panel title={paymentType === "hourly" ? t("contracts.submitHourly") : t("contracts.submitWork")}>
      <form className="space-y-4" noValidate onSubmit={(ev) => { ev.preventDefault(); const fd = new FormData(ev.currentTarget); a.run(() => api(`/api/contracts/${contractId}/submissions`, { form: fd })); }}>
        {a.error && <Alert>{a.error}</Alert>}
        {paymentType === "milestone" && (
          <Field label={t("contracts.milestone")} htmlFor="milestoneId" required>
            <select id="milestoneId" name="milestoneId" className="input">{milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></Field>)}
        {/* Hourly: the hours are everything in the work diary that hasn't been sent yet. */}
        {paymentType === "hourly" && <>
          <input type="hidden" name="fromDiary" value="1" />
          <p className="rounded-lg bg-brand-light p-3 text-sm text-navy">{unsentMinutes > 0
            ? t("diary.toSend", { h: `${Math.floor(unsentMinutes / 60)}:${String(unsentMinutes % 60).padStart(2, "0")}` })
            : t("diary.nothingToSend")}</p>
          {weeklyHourLimit != null && <p className="text-xs text-slate-600">{t("diary.limit", { n: weeklyHourLimit })}</p>}
        </>}
        <Field label={t("contracts.messageToClient")} htmlFor="message" required><textarea id="message" name="message" rows={4} className="input" placeholder={t("contracts.messagePlaceholder")} /></Field>
        <Field label={t("contracts.attachFile")} htmlFor="file" hint={t("contracts.attachHint")}><input id="file" name="file" type="file" className="block text-sm" /></Field>
        <button className="btn-primary" disabled={a.busy || (paymentType === "hourly" && unsentMinutes === 0)}>{a.busy ? t("contracts.submitting") : t("common.submit")}</button>
      </form>
    </Panel>
  );
}

/* ---------- Client: review a submission ---------- */
export function ReviewSubmission({ contractId, submissionId }: { contractId: string; submissionId: string }) {
  const { t } = useT();
  const a = useAction(); const [fb, setFb] = useState("");
  return (
    <div className="space-y-3 rounded-lg border border-gold bg-gold/10 p-4">
      {a.error && <Alert>{a.error}</Alert>}
      <label htmlFor={`fb-${submissionId}`} className="label">{t("contracts.feedbackLabel")}</label>
      <textarea id={`fb-${submissionId}`} rows={3} className="input" value={fb} onChange={(e) => setFb(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={a.busy} onClick={() => a.run(() => api(`/api/contracts/${contractId}/submissions/${submissionId}`, { body: { approve: true, feedback: fb || undefined } }))}>{t("contracts.approve")}</button>
        <button className="btn-secondary" disabled={a.busy} onClick={() => a.run(() => api(`/api/contracts/${contractId}/submissions/${submissionId}`, { body: { approve: false, feedback: fb } }))}>{t("contracts.requestRevision")}</button>
      </div>
    </div>
  );
}

/* ---------- Either party: end, complete, dispute ---------- */
export function ContractControls({ contractId, canComplete, canCancel, canDispute, isPendingOffer }: {
  contractId: string; canComplete: boolean; canCancel: boolean; canDispute: boolean; isPendingOffer: boolean;
}) {
  const { t } = useT();
  const a = useAction(); const [dispute, setDispute] = useState(false);
  if (!canComplete && !canCancel && !canDispute) return null;
  return (
    <Panel title={t("contracts.actions")}>
      {a.error && <Alert>{a.error}</Alert>}
      <div className="flex flex-wrap gap-2">
        {canComplete && <button className="btn-primary" disabled={a.busy} onClick={() => { if (confirm(t("contracts.completeConfirm"))) a.run(() => api(`/api/contracts/${contractId}/complete`, { method: "POST" })); }}>{t("contracts.markComplete")}</button>}
        {canCancel && <button className="btn-danger" disabled={a.busy} onClick={() => { const r = prompt(isPendingOffer ? t("contracts.withdrawReason") : t("contracts.endReason")); if (r) a.run(() => api(`/api/contracts/${contractId}/cancel`, { body: { reason: r } })); }}>{isPendingOffer ? t("contracts.withdrawOffer") : t("contracts.endContract")}</button>}
        {canDispute && <button className="btn-secondary" onClick={() => setDispute(!dispute)}>{t("contracts.openDispute")}</button>}
      </div>
      {dispute && (
        <form className="space-y-3" onSubmit={(ev) => { ev.preventDefault(); const reason = String(new FormData(ev.currentTarget).get("reason")); a.run(() => api(`/api/contracts/${contractId}/disputes`, { body: { reason } })); }}>
          <Field label={t("contracts.disputeQuestion")} htmlFor="reason" hint={t("contracts.disputeHint")} required>
            <textarea id="reason" name="reason" rows={4} className="input" minLength={20} required /></Field>
          <button className="btn-danger" disabled={a.busy}>{t("contracts.submitDispute")}</button>
        </form>
      )}
    </Panel>
  );
}

/* ---------- Reviews ---------- */
const CRITERIA = [["rating", "overall"], ["professionalism", "professionalism"], ["communication", "communication"], ["quality", "quality"], ["onTime", "onTime"]] as const;

function Stars({ name, label }: { name: string; label: string }) {
  const { t } = useT();
  const [v, setV] = useState(5);
  return (
    <fieldset className="flex flex-wrap items-center justify-between gap-2">
      <legend className="sr-only">{label}</legend>
      <span className="text-sm font-medium text-navy" aria-hidden>{label}</span>
      <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className="cursor-pointer text-2xl leading-none">
          <input type="radio" name={name} value={n} checked={v === n} onChange={() => setV(n)} className="peer sr-only" />
          <span aria-hidden className={`${n <= v ? "text-gold" : "text-slate-300"} rounded peer-focus-visible:ring-2 peer-focus-visible:ring-brand`}>★</span>
          <span className="sr-only">{t("contracts.starOf", { label, n })}</span>
        </label>))}</div>
    </fieldset>
  );
}

export function ReviewForm({ contractId, otherName, sealed = false }: { contractId: string; otherName: string; sealed?: boolean }) {
  const { t } = useT();
  const a = useAction();
  return (
    <Panel title={t("contracts.reviewTitle", { name: otherName })}>
      <form className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); const f = Object.fromEntries([...new FormData(ev.currentTarget)].filter(([, v]) => v !== "")); a.run(() => api(`/api/contracts/${contractId}/reviews`, { body: f })); }}>
        {a.error && <Alert>{a.error}</Alert>}
        <div className="space-y-3">{CRITERIA.map(([k, l]) => <Stars key={k} name={k} label={t(`contracts.${l}`)} />)}</div>
        <Field label={t("contracts.writtenFeedback")} htmlFor="comment" hint={t("reviewsPrivate.publicHint")}><textarea id="comment" name="comment" rows={4} maxLength={3000} className="input" /></Field>
        <fieldset className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <legend className="px-1 text-sm font-semibold text-navy">{t("reviewsPrivate.title")}</legend>
          <p className="text-sm text-slate-700">{t("reviewsPrivate.intro", { name: otherName })}</p>
          <Field label={t("reviewsPrivate.scoreLabel", { name: otherName })} htmlFor="privateScore">
            <select id="privateScore" name="privateScore" className="input max-w-xs" defaultValue=""><option value="">{t("reviewsPrivate.skip")}</option>
              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((n) => <option key={n} value={n}>{n === 10 ? t("reviewsPrivate.score10") : n === 0 ? t("reviewsPrivate.score0") : String(n)}</option>)}</select></Field>
          <Field label={t("reviewsPrivate.noteLabel")} htmlFor="privateNote"><textarea id="privateNote" name="privateNote" rows={2} maxLength={1000} className="input" /></Field>
        </fieldset>
        <p className="text-xs text-slate-600">{sealed ? t("reviewsPrivate.blindSealed", { name: otherName }) : t("reviewsPrivate.blind", { name: otherName })}</p>
        <button className="btn-primary" disabled={a.busy}>{a.busy ? t("contracts.posting") : t("contracts.postReview")}</button>
      </form>
    </Panel>
  );
}

export function ReplyToReview({ reviewId }: { reviewId: string }) {
  const { t } = useT();
  const a = useAction(); const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="text-sm font-semibold text-brand underline underline-offset-2" onClick={() => setOpen(true)}>{t("reviewsPage.replyButton")}</button>;
  return (
    <form className="space-y-2" onSubmit={(ev) => { ev.preventDefault(); const reply = String(new FormData(ev.currentTarget).get("reply") ?? ""); a.run(() => api(`/api/reviews/${reviewId}/reply`, { body: { reply } })); }}>
      {a.error && <Alert>{a.error}</Alert>}
      <label htmlFor={`reply-${reviewId}`} className="label">{t("reviewsPage.replyFieldLabel")}</label>
      <textarea id={`reply-${reviewId}`} name="reply" rows={3} minLength={2} maxLength={1000} required className="input" />
      <p className="text-xs text-slate-600">{t("reviewsPage.replyHint")}</p>
      <div className="flex gap-2"><button className="btn-primary min-h-[36px] py-1" disabled={a.busy}>{t("reviewsPage.replyPost")}</button><button type="button" className="btn-secondary min-h-[36px] py-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button></div>
    </form>
  );
}

export function ReportReviewButton({ reviewId }: { reviewId: string }) {
  const { t } = useT();
  const a = useAction();
  return (<>{a.error && <p role="alert" className="text-xs text-red-700">{a.error}</p>}
    <button className="text-xs text-red-700 underline" disabled={a.busy} onClick={() => { const r = prompt(t("contracts.reportPrompt")); if (r) a.run(() => api(`/api/reviews/${reviewId}/report`, { body: { reason: r } })); }}>{t("contracts.reportReview")}</button></>);
}

/* ---------- Messaging entry point (client) ---------- */
export function MessageButton({ freelancerId, jobId, label }: { freelancerId: string; jobId?: string; label?: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false); const a = useAction();
  if (!open) return <button type="button" className="btn-secondary min-h-[36px] py-1" onClick={() => setOpen(true)}>{label ?? t("contracts.message")}</button>;
  return (
    <form className="w-full space-y-2" onSubmit={(ev) => { ev.preventDefault(); const text = String(new FormData(ev.currentTarget).get("body"));
      a.run(async () => { const r = await api<{ conversation: { id: string } }>("/api/conversations", { body: { freelancerId, jobId, body: text } }); location.href = `/dashboard/messages/${r.conversation.id}`; }, false); }}>
      {a.error && <Alert>{a.error}</Alert>}
      <label htmlFor={`msg-${freelancerId}`} className="label">{t("contracts.messageLabel")}</label>
      <textarea id={`msg-${freelancerId}`} name="body" rows={3} required maxLength={5000} className="input" placeholder={t("contracts.messageStarter")} />
      <div className="flex gap-2"><button className="btn-primary min-h-[36px] py-1" disabled={a.busy}>{t("common.send")}</button><button type="button" className="btn-secondary min-h-[36px] py-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button></div>
    </form>
  );
}

/** Client pays one item through Chapa: we ask our server for a Chapa checkout link and send the browser there. */
export function PayButton({ contractId, milestoneId, label }: { contractId: string; milestoneId: string | null; label: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  return (<span className="inline-flex flex-col items-end gap-1">
    <button type="button" className="btn-primary min-h-[36px] px-3 py-1.5 text-sm" disabled={busy} onClick={async () => {
      setBusy(true); setErr(null);
      try { const r = await api<{ checkoutUrl: string }>(`/api/contracts/${contractId}/payments`, { body: { milestoneId } }); window.location.href = r.checkoutUrl; }
      catch (e) { setErr(e instanceof ApiError ? e.message : t("common.failed")); setBusy(false); }
    }}>{busy ? t("payments.redirecting") : label}</button>
    {err && <span role="alert" className="text-xs text-red-700">{err}</span>}
  </span>);
}
