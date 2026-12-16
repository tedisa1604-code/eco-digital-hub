"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
import { useT } from "@/i18n/client";

export type PayAccount = { id: number; provider: string; kind: string; accountName: string; accountNumber: string; instructions: string | null; hasLogo: boolean };
export type PayItem = { milestoneId: string | null; title: string; amountLabel: string; breakdown?: string | null };

/** Bank / mobile-money transfer: pick what to pay for and where, send the money, then upload the receipt for an admin to check. */
export function ManualPay({ contractId, items, accounts }: { contractId: string; items: PayItem[]; accounts: PayAccount[] }) {
  const { t } = useT();
  const [item, setItem] = useState(0);
  const [acc, setAcc] = useState<number | null>(accounts.length === 1 ? accounts[0].id : null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const chosen = accounts.find((a) => a.id === acc);
  const n0 = items.length > 1 ? 1 : 0; // step numbers: skip "what are you paying for" when there's only one item
  return (
    <form className="mt-4 space-y-4 rounded-lg border border-slate-200 p-4" onSubmit={async (e) => {
      e.preventDefault(); setErr(null);
      if (!chosen) { setErr(t("manualPay.chooseAccount")); return; }
      const fd = new FormData(e.currentTarget);
      fd.set("accountId", String(chosen.id)); fd.set("milestoneId", items[item].milestoneId ?? "");
      setBusy(true);
      try { await api(`/api/contracts/${contractId}/payments/manual`, { form: fd }); location.href = `/dashboard/contracts/${contractId}?submitted=1`; }
      catch (er) { setErr(er instanceof ApiError ? er.message : t("common.failed")); setBusy(false); }
    }}>
      <h3 className="text-base">{t("manualPay.title")}</h3>
      {err && <Alert kind="error">{err}</Alert>}

      {items.length > 1 && <fieldset><legend className="mb-2 text-sm font-semibold text-navy">1. {t("manualPay.step1")}</legend>
        <div className="space-y-2">{items.map((i, n) => (
          <label key={i.milestoneId ?? "all"} className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 text-sm ${n === item ? "border-brand bg-brand-light" : "border-slate-200"}`}>
            <span><input type="radio" name="_item" className="me-2 accent-brand" checked={n === item} onChange={() => setItem(n)} />{i.title}</span><span className="font-semibold">{i.amountLabel}</span>
          </label>))}</div></fieldset>}

      <fieldset><legend className="mb-2 text-sm font-semibold text-navy">{n0 + 1}. {t("manualPay.step2", { amount: items[item].amountLabel })}</legend>
        {items[item].breakdown && <p className="-mt-1 mb-2 text-xs text-slate-500">{items[item].breakdown}</p>}
        <div className="grid gap-2 sm:grid-cols-2">{accounts.map((a) => (
          <label key={a.id} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${acc === a.id ? "border-brand bg-brand-light ring-1 ring-brand" : "border-slate-200 hover:border-slate-300"}`}>
            <input type="radio" name="_acc" className="sr-only" checked={acc === a.id} onChange={() => setAcc(a.id)} />
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-slate-200">
              {a.hasLogo ? <img src={`/api/payment-accounts/${a.id}/logo`} alt="" className="max-h-10 max-w-10 object-contain" /> : <span className="text-xs font-bold text-navy">{a.provider.slice(0, 3).toUpperCase()}</span>}
            </span>
            <span className="min-w-0 text-sm">
              <span className="block font-semibold text-navy">{a.provider}</span>
              <span className="block text-slate-600">{a.accountName}</span>
              <span className="mt-0.5 flex items-center gap-2"><span className="font-mono tracking-wide">{a.accountNumber}</span>
                <button type="button" className="text-xs font-semibold text-brand" onClick={(e) => { e.preventDefault(); navigator.clipboard?.writeText(a.accountNumber); setCopied(a.id); }}>
                  {copied === a.id ? t("manualPay.copied") : t("manualPay.copy")}</button></span>
            </span>
          </label>))}</div>
        {chosen?.instructions && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{chosen.instructions}</p>}
      </fieldset>

      <fieldset className="space-y-3"><legend className="mb-1 text-sm font-semibold text-navy">{n0 + 2}. {t("manualPay.step3")}</legend>
        <Field label={t("manualPay.reference")} htmlFor="mp-ref" required hint={t("manualPay.referenceHint")}>
          <input id="mp-ref" name="reference" required minLength={4} maxLength={60} autoComplete="off" className="input font-mono uppercase" /></Field>
        <Field label={t("manualPay.receipt")} htmlFor="mp-file" required hint={t("manualPay.receiptHint")}>
          <input id="mp-file" name="file" type="file" required accept="image/png,image/jpeg,image/webp,application/pdf" className="input" /></Field>
      </fieldset>
      <p className="text-xs text-slate-500">{t("manualPay.note")}</p>
      <button className="btn-primary" disabled={busy}>{busy ? t("common.sending") : t("manualPay.submit")}</button>
    </form>
  );
}
