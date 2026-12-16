"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
import { useT } from "@/i18n/client";

export function ContactForm({ name = "", email = "" }: { name?: string; email?: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (sent) return <div className="card p-6"><Alert kind="success">{t("contactPage.sent")}</Alert></div>;
  return (
    <form className="card space-y-4 p-6" noValidate={false} onSubmit={async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)); setBusy(true); setErr(null);
      try { await api("/api/contact", { body: v }); setSent(true); }
      catch (er) {
        const first = er instanceof ApiError && er.fields ? Object.values(er.fields).flat()[0] : undefined;
        setErr(first ? `${er instanceof ApiError ? er.message : ""} ${first}`.trim() : er instanceof ApiError ? er.message : t("common.failed"));
      } finally { setBusy(false); }
    }}>
      <h2 className="text-lg">{t("contactPage.formTitle")}</h2>
      {err && <Alert kind="error">{err}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("contactPage.name")} htmlFor="c-name" required><input id="c-name" name="name" defaultValue={name} required minLength={2} maxLength={120} autoComplete="name" className="input" /></Field>
        <Field label={t("contactPage.email")} htmlFor="c-email" required><input id="c-email" name="email" type="email" defaultValue={email} required maxLength={254} autoComplete="email" className="input" /></Field>
      </div>
      <Field label={t("contactPage.subject")} htmlFor="c-subject" required><input id="c-subject" name="subject" required minLength={3} maxLength={200} className="input" /></Field>
      <Field label={t("contactPage.message")} htmlFor="c-body" required hint={t("contactPage.messageHint")}><textarea id="c-body" name="body" rows={6} required minLength={10} maxLength={5000} className="input" /></Field>
      {/* Honeypot for bots; hidden from people and screen readers. */}
      <div aria-hidden="true" className="absolute -start-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <p className="text-xs text-slate-500">{t("contactPage.privacyNote")}</p>
      <button className="btn-primary" disabled={busy}>{busy ? t("common.sending") : t("contactPage.send")}</button>
    </form>
  );
}
