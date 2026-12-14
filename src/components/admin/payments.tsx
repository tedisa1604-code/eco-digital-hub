"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
import { useT } from "@/i18n/client";

export function ReviewPayment({ id }: { id: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const go = async (approve: boolean) => {
    let note: string | null = null;
    if (!approve) { note = prompt(t("adminPay.rejectPrompt")); if (!note) return; }
    setBusy(true); setErr(null);
    try { await api(`/api/admin/payments/${id}/review`, { body: { approve, note: note ?? undefined } }); location.reload(); }
    catch (e) { setErr(e instanceof ApiError ? e.message : t("common.failed")); setBusy(false); }
  };
  return (<div className="space-y-2">
    {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
    <label className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={checked} onChange={(e) => setChecked(e.target.checked)} />{t("adminPay.confirmCheck")}</label>
    <div className="flex flex-wrap gap-2">
      <button className="btn-primary min-h-[32px] px-3 py-1 text-xs" disabled={busy || !checked} onClick={() => go(true)}>{t("adminPay.approve")}</button>
      <button className="btn-danger min-h-[32px] px-3 py-1 text-xs" disabled={busy} onClick={() => go(false)}>{t("adminPay.reject")}</button>
    </div>
  </div>);
}

export function RefundPayment({ id }: { id: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  if (!open) return <button type="button" className="text-xs font-semibold text-red-700 underline" onClick={() => setOpen(true)}>{t("adminPay.refund")}</button>;
  return (<form className="w-56 space-y-2" onSubmit={async (e) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr(null);
    try { await api(`/api/admin/payments/${id}/refund`, { body: { reference: f.get("reference"), note: f.get("note") } }); location.reload(); }
    catch (e) { setErr(e instanceof ApiError ? e.message : t("common.failed")); setBusy(false); }
  }}>
    <p className="text-xs text-slate-600">{t("adminPay.refundHelp")}</p>
    {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
    <label className="block text-xs">{t("adminPay.refundRef")}<input name="reference" required minLength={3} maxLength={100} className="input mt-1 min-h-[32px] py-1 text-xs" /></label>
    <label className="block text-xs">{t("adminPay.refundNote")}<textarea name="note" required minLength={5} maxLength={1000} rows={2} className="input mt-1 text-xs" /></label>
    <div className="flex gap-2"><button className="btn-danger min-h-[32px] px-3 py-1 text-xs" disabled={busy}>{t("adminPay.refundConfirm")}</button>
      <button type="button" className="btn-secondary min-h-[32px] px-3 py-1 text-xs" onClick={() => setOpen(false)}>{t("common.cancel")}</button></div>
  </form>);
}

type Acc = { id: number; provider: string; kind: string; accountName: string; accountNumber: string; currency: string; instructions: string | null; sortOrder: number; isActive: boolean; hasLogo: boolean };

export function AccountForm({ providers, account }: { providers: { name: string; kind: string }[]; account?: Acc }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [kind, setKind] = useState(account?.kind ?? "wallet");
  const sfx = account ? `-${account.id}` : "-new";
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setErr(null);
      const fd = new FormData(e.currentTarget);
      try { await api(account ? `/api/admin/payment-accounts/${account.id}` : "/api/admin/payment-accounts", { method: account ? "PATCH" : "POST", form: fd }); location.reload(); }
      catch (er) { setErr(er instanceof ApiError ? [er.message, ...Object.entries(er.fields ?? {}).map(([k, v]) => `${k}: ${v.join(", ")}`)].join(" · ") : t("common.failed")); setBusy(false); }
    }}>
      {err && <Alert kind="error">{err}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("adminPay.provider")} htmlFor={`p${sfx}`} required>
          <input id={`p${sfx}`} name="provider" list="edh-providers" required defaultValue={account?.provider} className="input"
            onChange={(e) => { const m = providers.find((p) => p.name === e.target.value); if (m) setKind(m.kind); }} />
        </Field>
        <Field label={t("adminPay.kind")} htmlFor={`k${sfx}`}>
          <select id={`k${sfx}`} name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className="input">
            <option value="wallet">{t("adminPay.wallet")}</option><option value="bank">{t("adminPay.bank")}</option></select>
        </Field>
        <Field label={t("adminPay.accountName")} htmlFor={`n${sfx}`} required><input id={`n${sfx}`} name="accountName" required defaultValue={account?.accountName} className="input" /></Field>
        <Field label={t(kind === "wallet" ? "adminPay.phoneNumber" : "adminPay.accountNumber")} htmlFor={`a${sfx}`} required>
          <input id={`a${sfx}`} name="accountNumber" required defaultValue={account?.accountNumber} inputMode="numeric" className="input font-mono" /></Field>
        <Field label={t("adminPay.currency")} htmlFor={`c${sfx}`}><select id={`c${sfx}`} name="currency" defaultValue={account?.currency ?? "ETB"} className="input"><option>ETB</option><option>USD</option></select></Field>
        <Field label={t("adminPay.order")} htmlFor={`o${sfx}`}><input id={`o${sfx}`} name="sortOrder" type="number" min={0} max={999} defaultValue={account?.sortOrder ?? 0} className="input" /></Field>
      </div>
      <Field label={t("adminPay.instructions")} htmlFor={`i${sfx}`} hint={t("adminPay.instructionsHint")}><textarea id={`i${sfx}`} name="instructions" rows={2} defaultValue={account?.instructions ?? ""} className="input" /></Field>
      <Field label={t("adminPay.logo")} htmlFor={`l${sfx}`} hint={t("adminPay.logoHint")}><input id={`l${sfx}`} name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="input" /></Field>
      <button className="btn-primary" disabled={busy}>{busy ? t("common.saving") : account ? t("common.save") : t("adminPay.add")}</button>
    </form>
  );
}

export function AccountToggle({ id, isActive }: { id: number; isActive: boolean }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return <button className={`${isActive ? "btn-secondary" : "btn-primary"} min-h-[32px] px-3 py-1 text-xs`} disabled={busy} onClick={async () => {
    setBusy(true); const fd = new FormData(); fd.set("isActive", String(!isActive));
    try { await api(`/api/admin/payment-accounts/${id}`, { method: "PATCH", form: fd }); location.reload(); } catch { setBusy(false); }
  }}>{isActive ? t("adminPay.hideAccount") : t("adminPay.showAccount")}</button>;
}
