"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";

export function SaveJobButton({ jobId, saved: initial }: { jobId: string; saved: boolean }) {
  const [saved, setSaved] = useState(initial); const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="btn-secondary" aria-pressed={saved} disabled={busy} onClick={async () => {
      setBusy(true);
      try { await api(`/api/jobs/${jobId}/save`, { method: saved ? "DELETE" : "POST" }); setSaved(!saved); } finally { setBusy(false); }
    }}>{saved ? "★ Saved" : "☆ Save job"}</button>
  );
}

export function ProposalForm({ jobId, currency, questions, portfolio }: {
  jobId: string; currency: string; questions: string[]; portfolio: { id: string; title: string }[];
}) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({}); const [done, setDone] = useState(false);
  if (done) return <Alert kind="success">Your proposal was submitted. Track it in <a href="/dashboard/freelancer/proposals" className="font-semibold underline">My Proposals</a>.</Alert>;
  return (
    <form className="space-y-4" noValidate onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget);
      setBusy(true); setError(null); setFields({});
      try {
        await api(`/api/jobs/${jobId}/proposals`, { body: {
          coverLetter: f.get("coverLetter"), bidAmount: f.get("bidAmount"), deliveryDays: f.get("deliveryDays"),
          answers: questions.map((_, i) => f.get(`answer-${i}`) ?? ""), portfolioIds: f.getAll("portfolioIds"),
        } });
        setDone(true);
      } catch (err) { if (err instanceof ApiError) { setError(err.message); setFields(err.fields ?? {}); } else setError("Network error"); }
      finally { setBusy(false); }
    }}>
      {error && <Alert>{error}</Alert>}
      <Field label="Cover letter" htmlFor="coverLetter" error={fields.coverLetter?.[0]} hint="At least 50 characters. Explain your approach and relevant experience." required>
        <textarea id="coverLetter" name="coverLetter" rows={8} className="input" required minLength={50} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Your price (${currency})`} htmlFor="bidAmount" error={fields.bidAmount?.[0]} required>
          <input id="bidAmount" name="bidAmount" type="number" min="1" step="0.01" className="input" required /></Field>
        <Field label="Delivery time (days)" htmlFor="deliveryDays" error={fields.deliveryDays?.[0]} required>
          <input id="deliveryDays" name="deliveryDays" type="number" min="1" max="730" className="input" required /></Field>
      </div>
      {questions.map((q, i) => (
        <Field key={i} label={q} htmlFor={`answer-${i}`} required><textarea id={`answer-${i}`} name={`answer-${i}`} rows={3} className="input" required /></Field>
      ))}
      {portfolio.length > 0 && (
        <fieldset><legend className="label">Attach portfolio items (up to 5)</legend>
          <div className="space-y-2">{portfolio.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="portfolioIds" value={p.id} className="h-4 w-4 accent-brand" />{p.title}</label>
          ))}</div></fieldset>
      )}
      <button className="btn-primary w-full sm:w-auto" disabled={busy}>{busy ? "Submitting…" : "Submit proposal"}</button>
    </form>
  );
}

export function WithdrawButton({ proposalId }: { proposalId: string }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  return (<>
    {err && <Alert>{err}</Alert>}
    <button type="button" className="btn-danger" disabled={busy} onClick={async () => {
      if (!confirm("Withdraw this proposal? The client will no longer see it.")) return;
      setBusy(true); try { await api(`/api/proposals/${proposalId}/withdraw`, { method: "POST" }); location.reload(); }
      catch (e) { setErr(e instanceof Error ? e.message : "Failed"); setBusy(false); }
    }}>{busy ? "Withdrawing…" : "Withdraw proposal"}</button>
  </>);
}
