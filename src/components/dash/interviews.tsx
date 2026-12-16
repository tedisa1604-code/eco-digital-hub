"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert } from "@/components/ui";
import { useT } from "@/i18n/client";

/** Client: schedule an interview for a proposal (time is Ethiopia time). */
export function ScheduleInterview({ proposalId, onDone, onCancel }: { proposalId: string; onDone: () => void; onCancel: () => void }) {
  const { t } = useT();
  const [type, setType] = useState<"video" | "phone" | "in_person">("video");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  return (
    <form className="mt-3 space-y-3 rounded-lg border border-purple-200 bg-purple-50 p-4 text-sm" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr(null);
      try {
        await api(`/api/proposals/${proposalId}/interviews`, { body: { scheduledAt: f.get("at"), durationMinutes: f.get("dur"), meetingType: type, meetingDetails: f.get("details"), notes: f.get("notes") || undefined } });
        onDone();
      } catch (er) { setErr(er instanceof ApiError ? er.message : t("common.failed")); setBusy(false); }
    }}>
      <p className="font-semibold text-navy">{t("interviews.scheduleTitle")}</p>
      {err && <Alert>{err}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">{t("interviews.when")}<input name="at" type="datetime-local" required className="input mt-1" /><span className="text-xs text-slate-500">{t("interviews.eat")}</span></label>
        <label className="block">{t("interviews.duration")}<select name="dur" defaultValue="30" className="input mt-1">{[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{t("interviews.minutes", { n: m })}</option>)}</select></label>
      </div>
      <fieldset><legend>{t("interviews.how")}</legend><div className="mt-1 flex flex-wrap gap-3">
        {(["video", "phone", "in_person"] as const).map((k) => <label key={k} className="flex items-center gap-2"><input type="radio" className="accent-brand" checked={type === k} onChange={() => setType(k)} />{t(`interviews.m_${k}`)}</label>)}</div></fieldset>
      <label className="block">{t(`interviews.d_${type}`)}<input name="details" required maxLength={500} className="input mt-1" placeholder={type === "video" ? "https://meet.google.com/…" : type === "phone" ? "+251 9…" : ""} /></label>
      <label className="block">{t("interviews.notes")}<textarea name="notes" rows={2} maxLength={2000} className="input mt-1" /></label>
      <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{t("interviews.send")}</button><button type="button" className="btn-secondary" onClick={onCancel}>{t("common.cancel")}</button></div>
    </form>
  );
}

/** Buttons on an interview card: accept / decline (freelancer), cancel (both), mark done (client). */
export function InterviewActions({ id, isClient, response, past }: { id: string; isClient: boolean; response: string; past: boolean }) {
  const { t } = useT();
  const [mode, setMode] = useState<"" | "decline" | "cancel">(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const go = async (action: string, note?: string) => { setBusy(true); setErr(null);
    try { await api(`/api/interviews/${id}`, { body: { action, note } }); location.reload(); } catch (e) { setErr(e instanceof ApiError ? e.message : t("common.failed")); setBusy(false); } };
  if (mode) return (
    <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); go(mode, String(new FormData(e.currentTarget).get("note") ?? "")); }}>
      <label className="min-w-0 flex-1 text-xs">{t(mode === "decline" ? "interviews.declineNote" : "interviews.cancelNote")}<input name="note" required={mode === "decline"} maxLength={500} className="input mt-1 min-h-[34px] py-1 text-sm" /></label>
      <button className="btn-danger min-h-[34px] px-3 py-1 text-xs" disabled={busy}>{t(mode === "decline" ? "interviews.decline" : "interviews.cancel")}</button>
      <button type="button" className="btn-secondary min-h-[34px] px-3 py-1 text-xs" onClick={() => setMode("")}>{t("common.back")}</button>
      {err && <p role="alert" className="w-full text-xs text-red-700">{err}</p>}
    </form>);
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {!isClient && response === "pending" && !past && <button className="btn-primary min-h-[34px] px-3 py-1 text-xs" disabled={busy} onClick={() => go("accept")}>{t("interviews.accept")}</button>}
      {!isClient && response === "pending" && !past && <button className="btn-secondary min-h-[34px] px-3 py-1 text-xs" onClick={() => setMode("decline")}>{t("interviews.decline")}</button>}
      {isClient && past && <button className="btn-primary min-h-[34px] px-3 py-1 text-xs" disabled={busy} onClick={() => go("complete")}>{t("interviews.markDone")}</button>}
      <a href={`/api/interviews/${id}/ics`} className="btn-secondary min-h-[34px] px-3 py-1 text-xs no-underline">{t("interviews.addCalendar")}</a>
      <button className="min-h-[34px] px-2 text-xs font-semibold text-red-700 underline" onClick={() => setMode("cancel")}>{t("interviews.cancel")}</button>
      {err && <p role="alert" className="w-full text-xs text-red-700">{err}</p>}
    </div>);
}
