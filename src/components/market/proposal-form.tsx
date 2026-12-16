"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { formatMoney } from "@/lib/validators";
import { Alert } from "@/components/ui";
import { useT } from "@/i18n/client";

const DURATIONS = [7, 14, 30, 90, 180, 365];

export function SubmitProposal({ jobId, currency, hourly, feePercent, questions, portfolio, suggested, agencyName = null }: {
  jobId: string; currency: string; hourly: boolean; feePercent: number; questions: string[]; portfolio: { id: string; title: string }[]; suggested: string; agencyName?: string | null;
}) {
  const { t } = useT();
  const [bid, setBid] = useState(suggested);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string[]>>({});
  const n = Number(bid) || 0; const fee = (n * feePercent) / 100;
  const per = hourly ? t("common.perHour") : "";
  return (
    <form className="space-y-6" noValidate onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setError(null); setFe({});
      try {
        await api(`/api/jobs/${jobId}/proposals`, { body: { bidAmount: bid, deliveryDays: Number(f.get("duration")), coverLetter: f.get("coverLetter"),
          answers: questions.map((_, i) => f.get(`q${i}`) ?? ""), portfolioIds: f.getAll("portfolioIds"), asAgency: f.get("asAgency") === "on" } });
        location.href = "/dashboard/freelancer/proposals?sent=1";
      } catch (er) { if (er instanceof ApiError) { setError(er.message); setFe(er.fields ?? {}); } else setError(t("common.networkError")); setBusy(false); window.scrollTo({ top: 0, behavior: "smooth" }); }
    }}>
      {error && <Alert>{error}</Alert>}
      <section className="rounded-2xl border border-slate-200 bg-white" aria-labelledby="terms-h">
        <h2 id="terms-h" className="border-b border-slate-200 px-6 py-5 text-xl">{t("apply.terms")}</h2>
        <div className="space-y-0 divide-y divide-slate-200">
          <div className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div><label htmlFor="bid" className="font-semibold text-navy">{hourly ? t("apply.bidHourly") : t("apply.bidFixed")}</label>
              <p className="text-sm text-slate-600">{t("apply.bidHint")}</p></div>
            <div className="flex items-center gap-2"><span className="text-sm font-medium">{currency}</span>
              <input id="bid" type="number" min="1" step="0.01" value={bid} onChange={(e) => setBid(e.target.value)} className="input h-11 w-40 text-right" aria-invalid={!!fe.bidAmount} />
              <span className="w-8 text-sm">{per}</span></div>
          </div>
          {fe.bidAmount && <p className="field-error px-6">{fe.bidAmount[0]}</p>}
          <div className="flex items-center justify-between px-6 py-5"><p className="text-sm font-semibold text-navy">{t("apply.serviceFee", { pct: feePercent })}</p>
            <p className="text-sm">−{formatMoney(fee, currency)}{per}</p></div>
          <div className="flex items-center justify-between px-6 py-5"><div><p className="font-semibold text-navy">{t("apply.youReceive")}</p><p className="text-sm text-slate-600">{t("apply.youReceiveHint")}</p></div>
            <p className="text-lg font-semibold text-navy">{formatMoney(n - fee, currency)}{per}</p></div>
          <div className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor="duration" className="font-semibold text-navy">{t("apply.howLong")}</label>
            <select id="duration" name="duration" defaultValue="30" className="input h-11 sm:w-64">{DURATIONS.map((d) => <option key={d} value={d}>{t(`apply.durations.${d}`)}</option>)}</select>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white" aria-labelledby="add-h">
        <h2 id="add-h" className="border-b border-slate-200 px-6 py-5 text-xl">{t("apply.additional")}</h2>
        <div className="space-y-6 px-6 py-5">
          <div><label htmlFor="coverLetter" className="label">{t("apply.coverLetter")}</label>
            <textarea id="coverLetter" name="coverLetter" rows={10} maxLength={8000} required className="input" aria-invalid={!!fe.coverLetter}
              placeholder={t("apply.coverPlaceholder")} />
            <p className={fe.coverLetter ? "field-error" : "mt-1 text-xs text-slate-500"}>{fe.coverLetter?.[0] ?? t("apply.coverHint")}</p></div>
          {questions.map((q, i) => (
            <div key={i}><label htmlFor={`q${i}`} className="label">{q}</label><textarea id={`q${i}`} name={`q${i}`} rows={3} required className="input" /></div>))}
          {portfolio.length > 0 && (
            <fieldset><legend className="label">{t("apply.samples")}</legend>
              <div className="grid gap-2 sm:grid-cols-2">{portfolio.map((p) => (
                <label key={p.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" name="portfolioIds" value={p.id} className="h-4 w-4 accent-brand" />{p.title}</label>))}</div>
            </fieldset>)}
          {agencyName && <label className="flex items-start gap-3 rounded-lg border border-brand/30 bg-brand-light p-3 text-sm">
            <input type="checkbox" name="asAgency" className="mt-0.5 h-4 w-4 accent-brand" />
            <span><strong className="text-navy">{t("agency.sendAs", { name: agencyName })}</strong><span className="block text-xs text-slate-600">{t("agency.sendAsHint")}</span></span></label>}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button className="btn-primary min-w-[10rem]" disabled={busy}>{busy ? t("common.sending") : t("apply.sendProposal")}</button>
        <a href={`/jobs/${jobId}`} className="btn-secondary no-underline">{t("common.cancel")}</a>
      </div>
    </form>
  );
}
