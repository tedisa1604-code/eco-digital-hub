"use client";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
import { useT } from "@/i18n/client";

type Entry = { id: string; workDate: string; minutes: number; memo: string; source: string; submissionId: string | null; submissionStatus: string | null };
type Week = { start: string; end: string; minutes: number; entries: Entry[] };

const hhmm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;

/**
 * Hourly contracts: the freelancer logs time (by hand or with the timer) with a note of what was done;
 * the client sees every entry. Entries can be edited until they are sent with a submission.
 */
export function WorkDiary({ contractId, weeks, canEdit, weeklyHourLimit, timer, today, dates }: {
  contractId: string; weeks: Week[]; canEdit: boolean; weeklyHourLimit: number | null;
  timer: { startedAt: string; memo: string | null } | null; today: string; dates: Record<string, string>;
}) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!timer) return; const h = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(h); }, [timer]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); location.reload(); }
    catch (e) { setError(e instanceof ApiError ? e.message : t("common.networkError")); setBusy(false); }
  };
  const elapsed = timer ? Math.max(0, Math.round((now - new Date(timer.startedAt).getTime()) / 60_000)) : 0;
  const statusLabel = (e: Entry) => !e.submissionId ? t("diary.notSent") : e.submissionStatus === "approved" ? t("diary.approved") : e.submissionStatus === "revision_requested" ? t("diary.changes") : t("diary.sent");

  return (
    <section className="card space-y-5 p-6" aria-labelledby="diary-h">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="diary-h" className="text-lg">{t("diary.title")}</h2>
        {weeklyHourLimit && <p className="text-sm text-slate-600">{t("diary.limit", { n: weeklyHourLimit })}</p>}
      </div>
      <p className="text-sm text-slate-700">{canEdit ? t("diary.introFreelancer") : t("diary.introClient")}</p>
      {error && <Alert>{error}</Alert>}

      {canEdit && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form className="space-y-3 rounded-lg border border-slate-200 p-4" onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget);
            run(() => api(`/api/contracts/${contractId}/time/timer`, { body: { action: timer ? "stop" : "start", memo: String(f.get("memo") ?? "") || undefined } })); }}>
            <h3 className="text-base">{t("diary.timer")}</h3>
            {timer && <p className="text-2xl font-semibold tabular-nums text-navy" aria-live="polite">{hhmm(elapsed)} <span className="text-sm font-normal text-slate-600">{t("diary.running")}</span></p>}
            <Field label={t("diary.memo")} htmlFor="timer-memo"><input id="timer-memo" name="memo" maxLength={500} defaultValue={timer?.memo ?? ""} className="input" placeholder={t("diary.memoPlaceholder")} /></Field>
            <div className="flex flex-wrap gap-2">
              <button className={timer ? "btn-secondary" : "btn-primary"} disabled={busy}>{timer ? t("diary.stop") : t("diary.start")}</button>
              {timer && <button type="button" className="text-sm text-red-700 underline" disabled={busy} onClick={() => { if (confirm(t("diary.discardConfirm"))) run(() => api(`/api/contracts/${contractId}/time/timer`, { body: { action: "discard" } })); }}>{t("diary.discard")}</button>}
            </div>
            <p className="text-xs text-slate-600">{t("diary.timerHint")}</p>
          </form>
          <form className="space-y-3 rounded-lg border border-slate-200 p-4" onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget);
            run(() => api(`/api/contracts/${contractId}/time`, { body: { workDate: f.get("workDate"), hours: f.get("hours"), memo: f.get("memo") } })); }}>
            <h3 className="text-base">{t("diary.addManual")}</h3>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("diary.date")} htmlFor="d-date" required><input id="d-date" name="workDate" type="date" max={today} defaultValue={today} required className="input" /></Field>
              <Field label={t("diary.hours")} htmlFor="d-hours" required><input id="d-hours" name="hours" type="number" min="0.25" max="24" step="0.25" required className="input" /></Field>
            </div>
            <Field label={t("diary.memo")} htmlFor="d-memo" required><input id="d-memo" name="memo" minLength={3} maxLength={500} required className="input" placeholder={t("diary.memoPlaceholder")} /></Field>
            <button className="btn-primary" disabled={busy}>{t("diary.add")}</button>
          </form>
        </div>
      )}

      {weeks.length === 0 ? <p className="text-sm text-slate-600">{t("diary.empty")}</p> : (
        <div className="space-y-5">{weeks.map((w) => (
          <div key={w.start}>
            <h3 className="flex flex-wrap justify-between gap-2 text-sm font-semibold text-navy">
              <span>{t("diary.week", { from: dates[w.start] ?? w.start, to: dates[w.end] ?? w.end })}</span>
              <span>{t("diary.weekTotal", { h: hhmm(w.minutes) })}{weeklyHourLimit ? ` / ${weeklyHourLimit}:00` : ""}</span>
            </h3>
            <div className="relative mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={t("diary.week", { from: dates[w.start] ?? w.start, to: dates[w.end] ?? w.end })}>
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="border-b border-slate-200 text-start text-xs text-slate-600">
                  <th scope="col" className="py-2 pe-3 text-start font-medium">{t("diary.date")}</th><th scope="col" className="py-2 pe-3 text-end font-medium">{t("diary.hours")}</th>
                  <th scope="col" className="py-2 pe-3 text-start font-medium">{t("diary.memo")}</th><th scope="col" className="py-2 pe-3 text-start font-medium">{t("diary.status")}</th>
                  {canEdit && <th scope="col" className="py-2 text-end font-medium"><span className="sr-only">{t("common.edit")}</span></th>}</tr></thead>
                <tbody>{w.entries.map((e) => editing === e.id ? (
                  <tr key={e.id} className="border-b border-slate-100"><td colSpan={canEdit ? 5 : 4} className="py-3">
                    <form className="grid gap-2 sm:grid-cols-[150px_100px_1fr_auto]" onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget);
                      run(() => api(`/api/contracts/${contractId}/time/${e.id}`, { method: "PATCH", body: { workDate: f.get("workDate"), hours: f.get("hours"), memo: f.get("memo") } })); }}>
                      <label className="sr-only" htmlFor={`ed-d-${e.id}`}>{t("diary.date")}</label><input id={`ed-d-${e.id}`} name="workDate" type="date" max={today} defaultValue={e.workDate} className="input" />
                      <label className="sr-only" htmlFor={`ed-h-${e.id}`}>{t("diary.hours")}</label><input id={`ed-h-${e.id}`} name="hours" type="number" min="0.25" max="24" step="0.25" defaultValue={String(e.minutes / 60)} className="input" />
                      <label className="sr-only" htmlFor={`ed-m-${e.id}`}>{t("diary.memo")}</label><input id={`ed-m-${e.id}`} name="memo" minLength={3} maxLength={500} defaultValue={e.memo} className="input" />
                      <span className="flex gap-2"><button className="btn-primary min-h-[36px] py-1" disabled={busy}>{t("common.save")}</button><button type="button" className="btn-secondary min-h-[36px] py-1" onClick={() => setEditing(null)}>{t("common.cancel")}</button></span>
                    </form></td></tr>
                ) : (
                  <tr key={e.id} className="border-b border-slate-100 align-top">
                    <td className="py-2 pe-3 whitespace-nowrap">{dates[e.workDate] ?? e.workDate}</td>
                    <td className="py-2 pe-3 text-end tabular-nums">{hhmm(e.minutes)}</td>
                    <td className="py-2 pe-3">{e.memo}{e.source === "timer" && <span className="badge ms-2 bg-slate-100 text-slate-700">{t("diary.fromTimer")}</span>}</td>
                    <td className="py-2 pe-3 whitespace-nowrap">{statusLabel(e)}</td>
                    {canEdit && <td className="py-2 text-end whitespace-nowrap">{!e.submissionId && <>
                      <button type="button" className="text-brand underline underline-offset-2" onClick={() => setEditing(e.id)}>{t("common.edit")}</button>{" · "}
                      <button type="button" className="text-red-700 underline underline-offset-2" disabled={busy} onClick={() => { if (confirm(t("diary.deleteConfirm"))) run(() => api(`/api/contracts/${contractId}/time/${e.id}`, { method: "DELETE" })); }}>{t("common.delete")}</button></>}</td>}
                  </tr>))}</tbody>
              </table>
            </div>
          </div>))}
        </div>
      )}
    </section>
  );
}
