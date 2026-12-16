"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
import { useT } from "@/i18n/client";

function useRun() {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setError(null);
    try { await fn(); if (after) { after(); setBusy(false); } else location.reload(); }
    catch (e) { setError(e instanceof ApiError ? e.message : t("common.networkError")); setBusy(false); }
  };
  return { busy, error, run };
}

/** Step 1: number → text message with a code. Step 2: type the code. */
export function PhoneVerify({ phone, enabled }: { phone: string | null; enabled: boolean }) {
  const { t } = useT();
  const a = useRun();
  const [sentTo, setSentTo] = useState<string | null>(null);
  if (!enabled) return <Alert kind="info">{t("verify.smsOff")}</Alert>;
  return (<div className="space-y-4">
    {a.error && <Alert>{a.error}</Alert>}
    {!sentTo ? (
      <form className="space-y-3" onSubmit={(ev) => { ev.preventDefault(); const p = String(new FormData(ev.currentTarget).get("phone") ?? "");
        a.run(async () => { const r = await api<{ phone: string }>("/api/me/phone/send", { body: { phone: p } }); setSentTo(r.phone); }, () => undefined); }}>
        <Field label={t("verify.phoneLabel")} htmlFor="v-phone" hint={t("verify.phoneHint")} required>
          <input id="v-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" defaultValue={phone ?? ""} required className="input max-w-xs" /></Field>
        <button className="btn-primary" disabled={a.busy}>{a.busy ? t("common.sending") : t("verify.sendCode")}</button>
      </form>
    ) : (
      <form className="space-y-3" onSubmit={(ev) => { ev.preventDefault(); const code = String(new FormData(ev.currentTarget).get("code") ?? "");
        a.run(() => api("/api/me/phone/verify", { body: { code } })); }}>
        <p className="text-sm text-navy">{t("verify.codeSent", { phone: sentTo })}</p>
        <Field label={t("verify.codeLabel")} htmlFor="v-code" required>
          <input id="v-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required dir="ltr" className="input max-w-[10rem] tracking-widest" /></Field>
        <div className="flex flex-wrap gap-3"><button className="btn-primary" disabled={a.busy}>{t("verify.confirm")}</button>
          <button type="button" className="btn-secondary" onClick={() => setSentTo(null)}>{t("verify.changeNumber")}</button></div>
      </form>
    )}
  </div>);
}

const DOCS = ["national_id", "kebele_id", "passport", "driving_licence"] as const;

export function IdUpload({ fullName }: { fullName: string }) {
  const { t } = useT();
  const a = useRun();
  return (
    <form className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); const fd = new FormData(ev.currentTarget); a.run(() => api("/api/me/id-verification", { form: fd })); }}>
      {a.error && <Alert>{a.error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("verify.docType")} htmlFor="v-doc" required>
          <select id="v-doc" name="docType" required className="input">{DOCS.map((d) => <option key={d} value={d}>{t(`verify.doc_${d}`)}</option>)}</select></Field>
        <Field label={t("verify.nameOnDoc")} htmlFor="v-name" hint={t("verify.nameOnDocHint")} required>
          <input id="v-name" name="nameOnDoc" required minLength={2} maxLength={120} defaultValue={fullName} className="input" /></Field>
      </div>
      <Field label={t("verify.front")} htmlFor="v-front" required><input id="v-front" name="front" type="file" accept="image/png,image/jpeg,image/webp" required className="block text-sm" /></Field>
      <Field label={t("verify.back")} htmlFor="v-back" hint={t("verify.backHint")}><input id="v-back" name="back" type="file" accept="image/png,image/jpeg,image/webp" className="block text-sm" /></Field>
      <Field label={t("verify.selfie")} htmlFor="v-selfie" hint={t("verify.selfieHint")} required><input id="v-selfie" name="selfie" type="file" accept="image/png,image/jpeg,image/webp" capture="user" required className="block text-sm" /></Field>
      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{t("verify.idPrivacy")}</p>
      <button className="btn-primary" disabled={a.busy}>{a.busy ? t("common.sending") : t("verify.submitId")}</button>
    </form>
  );
}

/** Admin: approve or reject one ID check. */
export function IdDecision({ id }: { id: string }) {
  const { t } = useT();
  const a = useRun(); const [reason, setReason] = useState("");
  return (<div className="space-y-2">
    {a.error && <Alert>{a.error}</Alert>}
    <label htmlFor={`rr-${id}`} className="label">{t("verify.rejectReasonLabel")}</label>
    <textarea id={`rr-${id}`} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="input" />
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-primary" disabled={a.busy} onClick={() => { if (confirm(t("verify.approveConfirm"))) a.run(() => api(`/api/admin/id-verifications/${id}`, { body: { approve: true } })); }}>{t("verify.approve")}</button>
      <button type="button" className="btn-secondary" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/id-verifications/${id}`, { body: { approve: false, reason } }))}>{t("verify.reject")}</button>
    </div>
  </div>);
}

/** Admin: confirm a member's phone after calling it, or remove the confirmation. */
export function PhoneByCall({ userId, verified }: { userId: string; verified: boolean }) {
  const { t } = useT();
  const a = useRun();
  return (<>{a.error && <p role="alert" className="text-xs text-red-700">{a.error}</p>}
    <button type="button" className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy}
      onClick={() => { if (confirm(verified ? t("verify.unconfirmPhoneConfirm") : t("verify.confirmPhoneConfirm"))) a.run(() => api(`/api/admin/users/${userId}/phone`, { body: { verified: !verified } })); }}>
      {verified ? t("verify.unconfirmPhone") : t("verify.confirmPhone")}</button></>);
}
