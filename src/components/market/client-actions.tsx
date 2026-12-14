"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { Alert } from "@/components/ui";
import { useT } from "@/i18n/client";

export function ShortlistButton({ freelancerId, shortlisted: init }: { freelancerId: string; shortlisted: boolean }) {
  const { t } = useT();
  const [on, setOn] = useState(init); const [busy, setBusy] = useState(false);
  return <button type="button" className="btn-secondary w-full" aria-pressed={on} disabled={busy} onClick={async () => {
    setBusy(true); try { await api(`/api/freelancers/${freelancerId}/shortlist`, { method: on ? "DELETE" : "POST" }); setOn(!on); } finally { setBusy(false); }
  }}>{on ? t("talent.shortlisted") : t("talent.addShortlist")}</button>;
}

export function InviteForm({ freelancerId, jobs }: { freelancerId: string; jobs: { id: string; title: string }[] }) {
  const { t } = useT();
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null); const [busy, setBusy] = useState(false);
  if (!jobs.length) return <p className="text-sm">{t("talent.publishToInvite")}</p>;
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(null);
      try { await api(`/api/jobs/${f.get("jobId")}/invite`, { body: { freelancerId, message: f.get("message") || undefined } });
        setMsg({ kind: "success", text: t("talent.inviteSent") }); }
      catch (err) { setMsg({ kind: "error", text: err instanceof Error ? err.message : t("common.failed") }); } finally { setBusy(false); }
    }}>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div><label htmlFor="inv-job" className="label">{t("talent.job")}</label>
        <select id="inv-job" name="jobId" className="input">{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></div>
      <div><label htmlFor="inv-msg" className="label">{t("talent.inviteMessage")}</label><textarea id="inv-msg" name="message" rows={3} maxLength={2000} className="input" /></div>
      <button className="btn-primary w-full" disabled={busy}>{busy ? t("common.sending") : t("talent.invite")}</button>
    </form>
  );
}
