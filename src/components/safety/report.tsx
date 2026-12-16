"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { useT } from "@/i18n/client";

const REASONS = ["spam", "scam", "harassment", "inappropriate", "fake", "off_platform_payment", "other"] as const;

/** "Report" link that opens a short form (reason + optional details). */
export function ReportButton({ targetType, targetId, compact = false }: { targetType: "user" | "job" | "message"; targetId: string; compact?: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null); const [done, setDone] = useState(false);
  if (done) return <span role="status" className="text-xs font-semibold text-brand">{t("safety.reported")}</span>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={`${compact ? "text-[11px]" : "text-xs"} font-semibold text-slate-500 underline hover:text-red-700`}>{t(`safety.report_${targetType}`)}</button>;
  return (
    <form className="mt-2 w-full max-w-sm space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-start text-sm shadow-sm" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr(null);
      try { await api("/api/reports", { body: { targetType, targetId, reason: f.get("reason"), details: f.get("details") || undefined } }); setDone(true); }
      catch (er) { setErr(er instanceof ApiError ? er.message : t("common.failed")); setBusy(false); }
    }}>
      <p className="font-semibold text-navy">{t(`safety.report_${targetType}`)}</p>
      <label className="block text-xs">{t("safety.reason")}
        <select name="reason" required className="input mt-1 min-h-[36px] py-1 text-sm" defaultValue="">
          <option value="" disabled>{t("safety.pick")}</option>
          {REASONS.map((r) => <option key={r} value={r}>{t(`moderation.r_${r}`)}</option>)}
        </select></label>
      <label className="block text-xs">{t("safety.details")}<textarea name="details" maxLength={2000} rows={3} className="input mt-1 text-sm" /></label>
      <p className="text-[11px] text-slate-500">{t("safety.private")}</p>
      {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
      <div className="flex gap-2"><button className="btn-danger min-h-[32px] px-3 py-1 text-xs" disabled={busy}>{t("safety.send")}</button>
        <button type="button" className="btn-secondary min-h-[32px] px-3 py-1 text-xs" onClick={() => setOpen(false)}>{t("common.cancel")}</button></div>
    </form>
  );
}

/** Block / unblock toggle for message threads. */
export function BlockButton({ userId, blocked }: { userId: string; blocked: boolean }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return <button type="button" disabled={busy} className="text-xs font-semibold text-slate-500 underline hover:text-red-700" onClick={async () => {
    if (!blocked && !confirm(t("safety.blockConfirm"))) return;
    setBusy(true);
    try { await api("/api/blocks", { method: blocked ? "DELETE" : "POST", body: { userId } }); location.reload(); } catch { setBusy(false); }
  }}>{t(blocked ? "safety.unblock" : "safety.block")}</button>;
}

/** Moderator decision on a report: action taken or dismissed, with a note kept in the record. */
export function ReportDecision({ id }: { id: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget);
      const status = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
      setBusy(true); setErr(null);
      try { await api(`/api/moderation/reports/${id}`, { body: { status, note: f.get("note") } }); location.reload(); }
      catch (er) { setErr(er instanceof ApiError ? er.message : t("common.failed")); setBusy(false); }
    }}>
      <label className="min-w-0 flex-1 text-xs">{t("moderation.note")}<input name="note" required minLength={3} maxLength={2000} className="input mt-1 min-h-[34px] py-1 text-sm" /></label>
      <button name="status" value="actioned" className="btn-primary min-h-[34px] px-3 py-1 text-xs" disabled={busy}>{t("moderation.actioned")}</button>
      <button name="status" value="dismissed" className="btn-secondary min-h-[34px] px-3 py-1 text-xs" disabled={busy}>{t("moderation.dismiss")}</button>
      {err && <p role="alert" className="w-full text-xs text-red-700">{err}</p>}
    </form>
  );
}
