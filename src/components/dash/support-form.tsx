"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
import { useT } from "@/i18n/client";
export function SupportForm() {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ k: "success" | "error"; t: string } | null>(null);
  return (<form className="card space-y-4 p-6" onSubmit={async (e) => {
    e.preventDefault(); const form = e.currentTarget; const v = Object.fromEntries(new FormData(form)); setBusy(true); setMsg(null);
    try { await api("/api/support", { body: v }); form.reset(); location.reload(); } catch (er) { setMsg({ k: "error", t: er instanceof ApiError ? er.message : t("common.failed") }); } finally { setBusy(false); }
  }}>
    <h2 className="text-lg">{t("support.contact")}</h2>
    {msg && <Alert kind={msg.k}>{msg.t}</Alert>}
    <Field label={t("support.subject")} htmlFor="subject" required><input id="subject" name="subject" required minLength={3} maxLength={200} className="input" /></Field>
    <Field label={t("support.body")} htmlFor="body" required><textarea id="body" name="body" rows={5} required minLength={10} maxLength={5000} className="input" /></Field>
    <button className="btn-primary" disabled={busy}>{busy ? t("common.sending") : t("support.send")}</button>
  </form>);
}
