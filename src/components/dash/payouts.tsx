"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert } from "@/components/ui";
import { useT } from "@/i18n/client";

/** Payout request form: amount, currency and where to send it (bank account or Telebirr). */
export function PayoutForm({ available }: { available: Record<string, number> }) {
  const { t } = useT();
  const currencies = Object.keys(available).filter((c) => available[c] > 0);
  const [currency, setCurrency] = useState(currencies[0] ?? "ETB");
  const [method, setMethod] = useState<"bank" | "telebirr">("bank");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [done, setDone] = useState(false);
  if (!currencies.length) return <p className="text-sm">{t("payouts.nothingYet")}</p>;
  if (done) return <Alert kind="success">{t("payouts.sent")}</Alert>;
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr(null);
      const destination = method === "bank"
        ? { method, bank: f.get("bank"), accountName: f.get("accountName"), accountNumber: f.get("accountNumber") }
        : { method, accountName: f.get("accountName"), phone: f.get("phone") };
      try { await api("/api/me/withdrawals", { body: { amount: f.get("amount"), currency, destination } }); setDone(true); setTimeout(() => location.reload(), 1200); }
      catch (er) { setErr(er instanceof ApiError ? er.message : t("common.failed")); setBusy(false); }
    }}>
      {err && <Alert kind="error">{err}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">{t("payouts.amount")}
          <div className="mt-1 flex gap-2">
            <input name="amount" type="number" inputMode="decimal" min={1} step="0.01" max={available[currency]} required className="input min-w-0 flex-1" />
            {currencies.length > 1 ? <select aria-label={t("payouts.currency")} className="input w-24" value={currency} onChange={(e) => setCurrency(e.target.value)}>{currencies.map((c) => <option key={c}>{c}</option>)}</select>
              : <span className="grid place-items-center rounded-lg bg-canvas px-3 text-sm font-semibold">{currency}</span>}
          </div>
          <span className="mt-1 block text-xs text-slate-500">{t("payouts.upTo", { amount: `${available[currency].toFixed(2)} ${currency}` })}</span>
        </label>
        <fieldset className="text-sm"><legend className="font-medium">{t("payouts.method")}</legend>
          <div className="mt-2 flex gap-4">
            {(["bank", "telebirr"] as const).map((m) => <label key={m} className="flex items-center gap-2"><input type="radio" name="method" className="accent-brand" checked={method === m} onChange={() => setMethod(m)} />{t(`payouts.m_${m}`)}</label>)}
          </div>
        </fieldset>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {method === "bank" && <label className="block text-sm font-medium">{t("payouts.bank")}<input name="bank" required minLength={2} maxLength={80} className="input mt-1" placeholder="Commercial Bank of Ethiopia" /></label>}
        <label className="block text-sm font-medium">{t("payouts.accountName")}<input name="accountName" required minLength={2} maxLength={120} className="input mt-1" autoComplete="name" /></label>
        {method === "bank"
          ? <label className="block text-sm font-medium">{t("payouts.accountNumber")}<input name="accountNumber" required inputMode="numeric" pattern="[0-9 \-]{6,30}" className="input mt-1" /></label>
          : <label className="block text-sm font-medium">{t("payouts.phone")}<input name="phone" required inputMode="tel" pattern="(\+?251|0)?9[0-9]{8}" placeholder="09xxxxxxxx" className="input mt-1" autoComplete="tel" /></label>}
      </div>
      <p className="text-xs text-slate-500">{t("payouts.checkName")}</p>
      <button className="btn-primary" disabled={busy}>{t("payouts.request")}</button>
    </form>
  );
}

/** Admin: mark a payout as sent (with reference) or reject it with a reason. */
export function PayoutAdmin({ id }: { id: string }) {
  const { t } = useT();
  const [mode, setMode] = useState<"" | "paid" | "rejected">(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  if (!mode) return <div className="flex flex-wrap gap-2">
    <button type="button" className="btn-primary min-h-[32px] px-3 py-1 text-xs" onClick={() => setMode("paid")}>{t("payouts.markPaid")}</button>
    <button type="button" className="btn-danger min-h-[32px] px-3 py-1 text-xs" onClick={() => setMode("rejected")}>{t("payouts.reject")}</button></div>;
  return (
    <form className="w-60 space-y-2" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr(null);
      try { await api(`/api/admin/withdrawals/${id}`, { body: mode === "paid" ? { action: "paid", reference: f.get("v") } : { action: "rejected", note: f.get("v") } }); location.reload(); }
      catch (er) { setErr(er instanceof ApiError ? er.message : t("common.failed")); setBusy(false); }
    }}>
      {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
      <label className="block text-xs">{mode === "paid" ? t("payouts.refLabel") : t("payouts.reasonLabel")}
        {mode === "paid" ? <input name="v" required minLength={3} maxLength={100} className="input mt-1 min-h-[32px] py-1 text-xs" />
          : <textarea name="v" required minLength={5} maxLength={1000} rows={2} className="input mt-1 text-xs" />}</label>
      {mode === "paid" && <p className="text-xs text-slate-500">{t("payouts.paidHelp")}</p>}
      <div className="flex gap-2"><button className={`${mode === "paid" ? "btn-primary" : "btn-danger"} min-h-[32px] px-3 py-1 text-xs`} disabled={busy}>{t("common.save")}</button>
        <button type="button" className="btn-secondary min-h-[32px] px-3 py-1 text-xs" onClick={() => setMode("")}>{t("common.cancel")}</button></div>
    </form>
  );
}
