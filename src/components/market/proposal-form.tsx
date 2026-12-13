"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { formatMoney } from "@/lib/validators";
import { Alert } from "@/components/ui";

const DURATIONS: [number, string][] = [[7, "Less than 1 week"], [14, "1 to 2 weeks"], [30, "2 to 4 weeks"], [90, "1 to 3 months"], [180, "3 to 6 months"], [365, "More than 6 months"]];

export function SubmitProposal({ jobId, currency, hourly, feePercent, questions, portfolio, suggested }: {
  jobId: string; currency: string; hourly: boolean; feePercent: number; questions: string[]; portfolio: { id: string; title: string }[]; suggested: string;
}) {
  const [bid, setBid] = useState(suggested);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string[]>>({});
  const n = Number(bid) || 0; const fee = (n * feePercent) / 100;
  const per = hourly ? "/hr" : "";
  return (
    <form className="space-y-6" noValidate onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setError(null); setFe({});
      try {
        await api(`/api/jobs/${jobId}/proposals`, { body: { bidAmount: bid, deliveryDays: Number(f.get("duration")), coverLetter: f.get("coverLetter"),
          answers: questions.map((_, i) => f.get(`q${i}`) ?? ""), portfolioIds: f.getAll("portfolioIds") } });
        location.href = "/dashboard/freelancer/proposals?sent=1";
      } catch (er) { if (er instanceof ApiError) { setError(er.message); setFe(er.fields ?? {}); } else setError("Network error"); setBusy(false); window.scrollTo({ top: 0, behavior: "smooth" }); }
    }}>
      {error && <Alert>{error}</Alert>}
      <section className="rounded-2xl border border-slate-200 bg-white" aria-labelledby="terms-h">
        <h2 id="terms-h" className="border-b border-slate-200 px-6 py-5 text-xl">Terms</h2>
        <div className="space-y-0 divide-y divide-slate-200">
          <div className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div><label htmlFor="bid" className="font-semibold text-navy">{hourly ? "What is the rate you’d like to bid for this job?" : "What is the full amount you’d like to bid for this job?"}</label>
              <p className="text-sm text-slate-600">Total amount the client will see on your proposal.</p></div>
            <div className="flex items-center gap-2"><span className="text-sm font-medium">{currency}</span>
              <input id="bid" type="number" min="1" step="0.01" value={bid} onChange={(e) => setBid(e.target.value)} className="input h-11 w-40 text-right" aria-invalid={!!fe.bidAmount} />
              <span className="w-8 text-sm">{per}</span></div>
          </div>
          {fe.bidAmount && <p className="field-error px-6">{fe.bidAmount[0]}</p>}
          <div className="flex items-center justify-between px-6 py-5"><p className="text-sm font-semibold text-navy">{feePercent}% Eco Digital Hub service fee</p>
            <p className="text-sm">−{formatMoney(fee, currency)}{per}</p></div>
          <div className="flex items-center justify-between px-6 py-5"><div><p className="font-semibold text-navy">You’ll receive</p><p className="text-sm text-slate-600">The estimated amount you’ll receive after service fees.</p></div>
            <p className="text-lg font-semibold text-navy">{formatMoney(n - fee, currency)}{per}</p></div>
          <div className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor="duration" className="font-semibold text-navy">How long will this project take?</label>
            <select id="duration" name="duration" defaultValue="30" className="input h-11 sm:w-64">{DURATIONS.map(([d, l]) => <option key={d} value={d}>{l}</option>)}</select>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white" aria-labelledby="add-h">
        <h2 id="add-h" className="border-b border-slate-200 px-6 py-5 text-xl">Additional details</h2>
        <div className="space-y-6 px-6 py-5">
          <div><label htmlFor="coverLetter" className="label">Cover letter</label>
            <textarea id="coverLetter" name="coverLetter" rows={10} maxLength={8000} required className="input" aria-invalid={!!fe.coverLetter}
              placeholder="Introduce yourself, explain why you’re a strong fit, and how you’d approach this project." />
            <p className={fe.coverLetter ? "field-error" : "mt-1 text-xs text-slate-500"}>{fe.coverLetter?.[0] ?? "At least 50 characters."}</p></div>
          {questions.map((q, i) => (
            <div key={i}><label htmlFor={`q${i}`} className="label">{q}</label><textarea id={`q${i}`} name={`q${i}`} rows={3} required className="input" /></div>))}
          {portfolio.length > 0 && (
            <fieldset><legend className="label">Attach work samples from your portfolio (up to 5)</legend>
              <div className="grid gap-2 sm:grid-cols-2">{portfolio.map((p) => (
                <label key={p.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" name="portfolioIds" value={p.id} className="h-4 w-4 accent-brand" />{p.title}</label>))}</div>
            </fieldset>)}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button className="btn-primary min-w-[10rem]" disabled={busy}>{busy ? "Sending…" : "Send proposal"}</button>
        <a href={`/jobs/${jobId}`} className="btn-secondary no-underline">Cancel</a>
      </div>
    </form>
  );
}
