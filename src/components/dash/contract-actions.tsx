"use client";
import { useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";

function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const run = async (fn: () => Promise<unknown>, reload = true) => {
    setBusy(true); setError(null); setFields({});
    try { await fn(); if (reload) location.reload(); }
    catch (e) { if (e instanceof ApiError) { setError(e.message); setFields(e.fields ?? {}); } else setError("Network error"); setBusy(false); }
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
      <Field label="Contract title" htmlFor="title" error={e("title")} required><input id="title" name="title" defaultValue={defaultTitle} className="input" required /></Field>
      <fieldset><legend className="label">Payment type</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {([["fixed", "Fixed price", "One payment when the work is approved"], ["milestone", "Milestones", "Split the work into stages"], ["hourly", "Hourly", "Pay for hours worked"]] as const).map(([v, t, d]) => (
            <label key={v} className={`card cursor-pointer p-3 text-sm ${type === v ? "border-brand ring-2 ring-brand/30" : ""}`}>
              <input type="radio" name="ptype" value={v} checked={type === v} onChange={() => setType(v)} className="sr-only" />
              <span className="block font-semibold text-navy">{t}</span><span>{d}</span></label>))}
        </div></fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={type === "hourly" ? `Hourly rate (${currency})` : `Total amount (${currency})`} htmlFor="amount" error={e("amount")} required>
          <input id="amount" name="amount" type="number" min="1" step="0.01" defaultValue={defaultAmount} className="input" required /></Field>
        {type === "hourly" && <Field label="Weekly hour limit" htmlFor="weeklyHourLimit" error={e("weeklyHourLimit")} required>
          <input id="weeklyHourLimit" name="weeklyHourLimit" type="number" min="1" max="80" defaultValue="20" className="input" /></Field>}
      </div>
      {type === "milestone" && (
        <fieldset><legend className="label">Milestones</legend>
          {e("milestones") && <p className="field-error mb-2">{e("milestones")}</p>}
          <div className="space-y-2">{ms.map((m, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_140px_160px_auto]">
              <input aria-label={`Milestone ${i + 1} title`} placeholder="e.g. Homepage design" value={m.title} className="input" onChange={(ev) => setMs(ms.map((x, j) => j === i ? { ...x, title: ev.target.value } : x))} />
              <input aria-label={`Milestone ${i + 1} amount`} type="number" min="1" step="0.01" placeholder="Amount" value={m.amount} className="input" onChange={(ev) => setMs(ms.map((x, j) => j === i ? { ...x, amount: ev.target.value } : x))} />
              <input aria-label={`Milestone ${i + 1} due date`} type="date" value={m.dueDate} className="input" onChange={(ev) => setMs(ms.map((x, j) => j === i ? { ...x, dueDate: ev.target.value } : x))} />
              <button type="button" className="btn-secondary" disabled={ms.length === 1} onClick={() => setMs(ms.filter((_, j) => j !== i))}>Remove</button>
            </div>))}
            {ms.length < 20 && <button type="button" className="btn-secondary" onClick={() => setMs([...ms, { title: "", amount: "", dueDate: "" }])}>+ Add milestone</button>}
            <p className="text-xs text-slate-500">Milestone amounts must add up to the total amount.</p>
          </div></fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" htmlFor="startDate"><input id="startDate" name="startDate" type="date" className="input" /></Field>
        <Field label="Deadline" htmlFor="deadline" error={e("deadline")}><input id="deadline" name="deadline" type="date" className="input" /></Field>
      </div>
      <Field label="Scope / description" htmlFor="description" hint="Leave empty to use the job description."><textarea id="description" name="description" rows={4} className="input" /></Field>
      <Field label="Deliverables" htmlFor="deliverables"><textarea id="deliverables" name="deliverables" rows={3} className="input" placeholder="What exactly will be delivered?" /></Field>
      <Field label="Terms and conditions" htmlFor="terms"><textarea id="terms" name="terms" rows={3} className="input" placeholder="Revisions included, ownership of work, communication expectations…" /></Field>
      <Alert kind="info">The freelancer must accept this contract before work starts. Payments aren’t processed on the platform yet, so agree how payment will be made.</Alert>
      <button className="btn-primary" disabled={a.busy}>{a.busy ? "Sending offer…" : "Send contract offer"}</button>
    </form>
  );
}

/* ---------- Freelancer: accept / decline ---------- */
export function RespondPanel({ contractId }: { contractId: string }) {
  const a = useAction();
  return (
    <Panel title="You’ve received a contract offer">
      {a.error && <Alert>{a.error}</Alert>}
      <p className="text-sm">Review the terms above. Accepting starts the contract.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={a.busy} onClick={() => a.run(() => api(`/api/contracts/${contractId}/respond`, { body: { accept: true } }))}>Accept contract</button>
        <button className="btn-danger" disabled={a.busy} onClick={() => { const reason = prompt("Reason for declining (optional):"); if (reason !== null) a.run(() => api(`/api/contracts/${contractId}/respond`, { body: { accept: false, reason: reason || undefined } })); }}>Decline</button>
      </div>
    </Panel>
  );
}

/* ---------- Freelancer: submit work ---------- */
export function SubmitWorkForm({ contractId, paymentType, milestones, weeklyHourLimit }: {
  contractId: string; paymentType: string; milestones: { id: string; title: string }[]; weeklyHourLimit: number | null;
}) {
  const a = useAction();
  return (
    <Panel title={paymentType === "hourly" ? "Submit hours and work" : "Submit work for review"}>
      <form className="space-y-4" noValidate onSubmit={(ev) => { ev.preventDefault(); const fd = new FormData(ev.currentTarget); a.run(() => api(`/api/contracts/${contractId}/submissions`, { form: fd })); }}>
        {a.error && <Alert>{a.error}</Alert>}
        {paymentType === "milestone" && (
          <Field label="Milestone" htmlFor="milestoneId" required>
            <select id="milestoneId" name="milestoneId" className="input">{milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></Field>)}
        {paymentType === "hourly" && (
          <Field label={`Hours worked (max ${weeklyHourLimit ?? "—"} per week)`} htmlFor="hours" required>
            <input id="hours" name="hours" type="number" step="0.25" min="0.25" max={weeklyHourLimit ?? 168} className="input" /></Field>)}
        <Field label="Message to the client" htmlFor="message" required><textarea id="message" name="message" rows={4} className="input" placeholder="What did you complete? Where can the client find it?" /></Field>
        <Field label="Attach a file (optional)" htmlFor="file" hint="PDF, images, ZIP or Office files up to 10 MB."><input id="file" name="file" type="file" className="block text-sm" /></Field>
        <button className="btn-primary" disabled={a.busy}>{a.busy ? "Submitting…" : "Submit"}</button>
      </form>
    </Panel>
  );
}

/* ---------- Client: review a submission ---------- */
export function ReviewSubmission({ contractId, submissionId }: { contractId: string; submissionId: string }) {
  const a = useAction(); const [fb, setFb] = useState("");
  return (
    <div className="space-y-3 rounded-lg border border-gold bg-gold/10 p-4">
      {a.error && <Alert>{a.error}</Alert>}
      <label htmlFor={`fb-${submissionId}`} className="label">Feedback (required when asking for changes)</label>
      <textarea id={`fb-${submissionId}`} rows={3} className="input" value={fb} onChange={(e) => setFb(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={a.busy} onClick={() => a.run(() => api(`/api/contracts/${contractId}/submissions/${submissionId}`, { body: { approve: true, feedback: fb || undefined } }))}>Approve work</button>
        <button className="btn-secondary" disabled={a.busy} onClick={() => a.run(() => api(`/api/contracts/${contractId}/submissions/${submissionId}`, { body: { approve: false, feedback: fb } }))}>Request revision</button>
      </div>
    </div>
  );
}

/* ---------- Either party: end, complete, dispute ---------- */
export function ContractControls({ contractId, canComplete, canCancel, canDispute, isPendingOffer }: {
  contractId: string; canComplete: boolean; canCancel: boolean; canDispute: boolean; isPendingOffer: boolean;
}) {
  const a = useAction(); const [dispute, setDispute] = useState(false);
  if (!canComplete && !canCancel && !canDispute) return null;
  return (
    <Panel title="Contract actions">
      {a.error && <Alert>{a.error}</Alert>}
      <div className="flex flex-wrap gap-2">
        {canComplete && <button className="btn-primary" disabled={a.busy} onClick={() => { if (confirm("Mark this contract as completed? This ends the contract.")) a.run(() => api(`/api/contracts/${contractId}/complete`, { method: "POST" })); }}>Mark as completed</button>}
        {canCancel && <button className="btn-danger" disabled={a.busy} onClick={() => { const r = prompt(isPendingOffer ? "Reason for withdrawing the offer:" : "Reason for ending the contract (shared with the other party):"); if (r) a.run(() => api(`/api/contracts/${contractId}/cancel`, { body: { reason: r } })); }}>{isPendingOffer ? "Withdraw offer" : "End contract"}</button>}
        {canDispute && <button className="btn-secondary" onClick={() => setDispute(!dispute)}>Open a dispute</button>}
      </div>
      {dispute && (
        <form className="space-y-3" onSubmit={(ev) => { ev.preventDefault(); const reason = String(new FormData(ev.currentTarget).get("reason")); a.run(() => api(`/api/contracts/${contractId}/disputes`, { body: { reason } })); }}>
          <Field label="What went wrong?" htmlFor="reason" hint="At least 20 characters. An administrator will review the contract, submissions and messages." required>
            <textarea id="reason" name="reason" rows={4} className="input" minLength={20} required /></Field>
          <button className="btn-danger" disabled={a.busy}>Submit dispute</button>
        </form>
      )}
    </Panel>
  );
}

/* ---------- Reviews ---------- */
const CRITERIA = [["rating", "Overall"], ["professionalism", "Professionalism"], ["communication", "Communication"], ["quality", "Quality of work"], ["onTime", "On-time delivery"]] as const;

function Stars({ name, label }: { name: string; label: string }) {
  const [v, setV] = useState(5);
  return (
    <fieldset className="flex flex-wrap items-center justify-between gap-2">
      <legend className="sr-only">{label}</legend>
      <span className="text-sm font-medium text-navy" aria-hidden>{label}</span>
      <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className="cursor-pointer text-2xl leading-none">
          <input type="radio" name={name} value={n} checked={v === n} onChange={() => setV(n)} className="peer sr-only" />
          <span aria-hidden className={`${n <= v ? "text-gold" : "text-slate-300"} rounded peer-focus-visible:ring-2 peer-focus-visible:ring-brand`}>★</span>
          <span className="sr-only">{label}: {n} of 5</span>
        </label>))}</div>
    </fieldset>
  );
}

export function ReviewForm({ contractId, otherName }: { contractId: string; otherName: string }) {
  const a = useAction();
  return (
    <Panel title={`Review ${otherName}`}>
      <form className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.currentTarget)); a.run(() => api(`/api/contracts/${contractId}/reviews`, { body: f })); }}>
        {a.error && <Alert>{a.error}</Alert>}
        <div className="space-y-3">{CRITERIA.map(([k, l]) => <Stars key={k} name={k} label={l} />)}</div>
        <Field label="Written feedback" htmlFor="comment"><textarea id="comment" name="comment" rows={4} maxLength={3000} className="input" /></Field>
        <button className="btn-primary" disabled={a.busy}>{a.busy ? "Posting…" : "Post review"}</button>
      </form>
    </Panel>
  );
}

export function ReportReviewButton({ reviewId }: { reviewId: string }) {
  const a = useAction();
  return (<>{a.error && <p role="alert" className="text-xs text-red-700">{a.error}</p>}
    <button className="text-xs text-red-700 underline" disabled={a.busy} onClick={() => { const r = prompt("Why should an administrator look at this review?"); if (r) a.run(() => api(`/api/reviews/${reviewId}/report`, { body: { reason: r } })); }}>Report review</button></>);
}

/* ---------- Messaging entry point (client) ---------- */
export function MessageButton({ freelancerId, jobId, label = "Message" }: { freelancerId: string; jobId?: string; label?: string }) {
  const [open, setOpen] = useState(false); const a = useAction();
  if (!open) return <button type="button" className="btn-secondary min-h-[36px] py-1" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <form className="w-full space-y-2" onSubmit={(ev) => { ev.preventDefault(); const text = String(new FormData(ev.currentTarget).get("body"));
      a.run(async () => { const r = await api<{ conversation: { id: string } }>("/api/conversations", { body: { freelancerId, jobId, body: text } }); location.href = `/dashboard/messages/${r.conversation.id}`; }, false); }}>
      {a.error && <Alert>{a.error}</Alert>}
      <label htmlFor={`msg-${freelancerId}`} className="label">Message</label>
      <textarea id={`msg-${freelancerId}`} name="body" rows={3} required maxLength={5000} className="input" placeholder="Hi! I’d like to talk about your proposal…" />
      <div className="flex gap-2"><button className="btn-primary min-h-[36px] py-1" disabled={a.busy}>Send</button><button type="button" className="btn-secondary min-h-[36px] py-1" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}
