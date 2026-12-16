"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/i18n/client";

function useAct() {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await fn(); location.reload(); } catch (e) { setErr(e instanceof Error ? e.message : t("common.failed")); setBusy(false); } };
  return { busy, err, run };
}

export function UserActions({ id, status, isFreelancer, verified, isSelf, emailVerified, isAdmin = false, adminIsPrimary = false, isModerator = false }: { id: string; status: string; isFreelancer: boolean; verified: boolean; isSelf: boolean; emailVerified: boolean; isAdmin?: boolean; adminIsPrimary?: boolean; isModerator?: boolean }) {
  const { t } = useT();
  const a = useAct();
  return (<div className="flex flex-wrap gap-1.5">
    {a.err && <p role="alert" className="w-full text-xs text-red-700">{a.err}</p>}
    {!emailVerified && <button className="btn-primary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/users/${id}/verify-email`, { method: "POST" }))}>{t("admin.verifyEmail")}</button>}
    {!isSelf && status === "active" && <button className="btn-danger min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => {
      const reason = prompt(t("admin.suspendReason")); if (reason === null) return;
      a.run(() => api(`/api/admin/users/${id}`, { method: "PATCH", body: { status: "suspended", reason } }));
    }}>{t("admin.suspend")}</button>}
    {!isSelf && status !== "active" && <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/users/${id}`, { method: "PATCH", body: { status: "active" } }))}>{t("admin.reactivate")}</button>}
    {!isSelf && status === "active" && <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => {
      if (confirm(t("admin.deactivateConfirm"))) a.run(() => api(`/api/admin/users/${id}`, { method: "PATCH", body: { status: "deactivated" } }));
    }}>{t("admin.deactivate")}</button>}
    {isFreelancer && (verified
      ? <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => { const notes = prompt(t("admin.unverifyReason")); if (notes !== null) a.run(() => api(`/api/admin/users/${id}/verify`, { body: { approve: false, notes } })); }}>{t("admin.unverify")}</button>
      : <button className="btn-primary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/users/${id}/verify`, { body: { approve: true } }))}>{t("admin.verifyProfile")}</button>)}
    {!isSelf && !adminIsPrimary && status === "active" && <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => {
      if (confirm(t(isAdmin ? "admin.revokeAdminConfirm" : "admin.grantAdminConfirm"))) a.run(() => api(`/api/admin/users/${id}/role`, { body: { admin: !isAdmin } }));
    }}>{t(isAdmin ? "admin.revokeAdmin" : "admin.grantAdmin")}</button>}
    {!isSelf && !isAdmin && status === "active" && <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => {
      if (confirm(t(isModerator ? "admin.revokeModConfirm" : "admin.grantModConfirm"))) a.run(() => api(`/api/admin/users/${id}/role`, { body: { role: "moderator", grant: !isModerator } }));
    }}>{t(isModerator ? "admin.revokeMod" : "admin.grantMod")}</button>}
  </div>);
}

export function JobModeration({ id, removed }: { id: string; removed: boolean }) {
  const { t } = useT();
  const a = useAct();
  return (<>{a.err && <p role="alert" className="text-xs text-red-700">{a.err}</p>}
    <button className={`${removed ? "btn-secondary" : "btn-danger"} min-h-[32px] px-2 py-1 text-xs`} disabled={a.busy} onClick={() => {
      const reason = prompt(removed ? t("admin.restoreReason") : t("admin.removeReason")); if (!reason || reason.length < 3) return;
      a.run(() => api(`/api/admin/jobs/${id}`, { body: { removed: !removed, reason } }));
    }}>{removed ? t("admin.restore") : t("admin.remove")}</button></>);
}

export function CategoryCreate() {
  const { t } = useT();
  const a = useAct();
  return (<form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); const name = new FormData(e.currentTarget).get("name"); a.run(() => api("/api/admin/categories", { body: { name } })); }}>
    <label htmlFor="cat-name" className="sr-only">{t("admin.newCategory")}</label>
    <input id="cat-name" name="name" required minLength={2} maxLength={100} className="input" placeholder={t("admin.newCategory")} />
    <button className="btn-primary shrink-0" disabled={a.busy}>{t("admin.addCategory")}</button>
    {a.err && <p role="alert" className="text-sm text-red-700">{a.err}</p>}
  </form>);
}

export function CategoryRow({ id, name, isActive }: { id: number; name: string; isActive: boolean }) {
  const { t } = useT();
  const a = useAct();
  return (<div className="flex flex-wrap gap-1.5">
    <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => { const n = prompt(t("admin.renamePrompt"), name); if (n && n !== name) a.run(() => api(`/api/admin/categories/${id}`, { method: "PATCH", body: { name: n } })); }}>{t("admin.rename")}</button>
    <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/categories/${id}`, { method: "PATCH", body: { isActive: !isActive } }))}>{isActive ? t("admin.hide") : t("admin.show")}</button>
    {a.err && <p role="alert" className="text-xs text-red-700">{a.err}</p>}
  </div>);
}

export function FeeEditor({ id, percent, isActive }: { id: number; percent: string; isActive: boolean }) {
  const { t } = useT();
  const a = useAct();
  return (<form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); const v = Number(new FormData(e.currentTarget).get("pct")); a.run(() => api(`/api/admin/fees/${id}`, { method: "PATCH", body: { percent: v } })); }}>
    <label htmlFor={`fee-${id}`} className="sr-only">{t("admin.percent")}</label>
    <input id={`fee-${id}`} name="pct" type="number" step="0.01" min="0" max="50" defaultValue={percent} className="input w-28" />%
    <button className="btn-primary min-h-[36px] py-1" disabled={a.busy}>{t("common.save")}</button>
    <button type="button" className="btn-secondary min-h-[36px] py-1" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/fees/${id}`, { method: "PATCH", body: { isActive: !isActive } }))}>{isActive ? t("admin.disable") : t("admin.enable")}</button>
    {a.err && <p role="alert" className="text-sm text-red-700">{a.err}</p>}
  </form>);
}

export function DisputeActions({ id, status }: { id: string; status: string }) {
  const { t } = useT();
  const a = useAct();
  if (["resolved", "closed"].includes(status)) return null;
  return (<form className="space-y-2" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    a.run(() => api(`/api/admin/disputes/${id}`, { body: { status: f.status, resolution: f.resolution || undefined, contractOutcome: f.contractOutcome || undefined } })); }}>
    {a.err && <p role="alert" className="text-sm text-red-700">{a.err}</p>}
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-sm">{t("admin.decision")}<select name="status" className="input mt-1" defaultValue="resolved"><option value="under_review">{t("admin.markReview")}</option><option value="resolved">{t("admin.resolve")}</option><option value="closed">{t("admin.closeNoAction")}</option></select></label>
      <label className="text-sm">{t("admin.outcome")}<select name="contractOutcome" className="input mt-1" defaultValue=""><option value="">{t("admin.choose")}</option><option value="active">{t("admin.outcomeActive")}</option><option value="completed">{t("admin.outcomeCompleted")}</option><option value="cancelled">{t("admin.outcomeCancelled")}</option></select></label>
    </div>
    <label className="block text-sm">{t("admin.resolutionNote")}<textarea name="resolution" rows={3} className="input mt-1" /></label>
    <button className="btn-primary min-h-[36px] py-1" disabled={a.busy}>{t("admin.saveDecision")}</button>
  </form>);
}

export function ReviewModeration({ id, hidden }: { id: string; hidden: boolean }) {
  const { t } = useT();
  const a = useAct();
  return (<div className="flex flex-wrap gap-2">{a.err && <p role="alert" className="text-xs text-red-700">{a.err}</p>}
    {!hidden && <button className="btn-danger min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/reviews/${id}`, { body: { hidden: true } }))}>{t("admin.hideReview")}</button>}
    <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/reviews/${id}`, { body: { hidden: false } }))}>{hidden ? t("admin.restoreReview") : t("admin.keepReview")}</button></div>);
}

export function TicketReply({ id, status }: { id: string; status: string }) {
  const { t } = useT();
  const a = useAct();
  return (<form className="space-y-2" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    a.run(() => api(`/api/admin/support/${id}`, { body: { status: f.status, reply: f.reply || undefined } })); }}>
    {a.err && <p role="alert" className="text-sm text-red-700">{a.err}</p>}
    <label className="block text-sm">{t("admin.replyLabel")}<textarea name="reply" rows={2} className="input mt-1" /></label>
    <div className="flex gap-2"><select aria-label={t("admin.ticketStatus")} name="status" defaultValue={status === "open" ? "in_progress" : status} className="input w-48">{["open", "in_progress", "resolved", "closed"].map((k) => <option key={k} value={k}>{t(`labels.ticketStatus.${k}`)}</option>)}</select>
      <button className="btn-primary min-h-[36px] py-1" disabled={a.busy}>{t("common.save")}</button></div>
  </form>);
}

/** Status for a public contact-form message. Replies go by email from the admin's own mailbox. */
export function ContactStatus({ id, status, email, subject }: { id: string; status: string; email: string; subject: string }) {
  const { t } = useT();
  const a = useAct();
  return (<div className="flex flex-wrap items-center gap-2">
    {a.err && <p role="alert" className="w-full text-xs text-red-700">{a.err}</p>}
    <a className="btn-secondary min-h-[32px] px-2 py-1 text-xs no-underline" href={`mailto:${email}?subject=${encodeURIComponent(`Re: ${subject}`)}`}>{t("admin.replyByEmail")}</a>
    <label className="sr-only" htmlFor={`cs-${id}`}>{t("admin.ticketStatus")}</label>
    <select id={`cs-${id}`} className="input w-auto py-1 text-xs" defaultValue={status} disabled={a.busy}
      onChange={(e) => { const v = e.target.value; a.run(() => api(`/api/admin/contact/${id}`, { method: "PATCH", body: { status: v } })); }}>
      {["open", "in_progress", "resolved", "closed"].map((s) => <option key={s} value={s}>{t(`labels.ticketStatus.${s}`)}</option>)}
    </select>
  </div>);
}

/** Admin: feature an open job for a number of days, or stop featuring it. */
export function JobFeature({ id, featured }: { id: string; featured: boolean }) {
  const { t } = useT();
  const a = useAct();
  return <div className="mt-2 flex items-center gap-2">
    {featured ? <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/jobs/${id}/feature`, { body: { days: 0 } }))}>{t("admin.unfeature")}</button>
      : <select aria-label={t("admin.feature")} className="input min-h-[32px] w-auto py-1 text-xs" defaultValue="" disabled={a.busy}
        onChange={(e) => e.target.value && a.run(() => api(`/api/admin/jobs/${id}/feature`, { body: { days: Number(e.target.value) } }))}>
        <option value="">{t("admin.feature")}</option>{[3, 7, 14, 30].map((d) => <option key={d} value={d}>{t("admin.featureDays", { n: d })}</option>)}</select>}
    {a.err && <span role="alert" className="text-xs text-red-700">{a.err}</span>}
  </div>;
}

/** Admin: verify or un-verify an agency. */
export function AgencyVerify({ id, verified }: { id: string; verified: boolean }) {
  const { t } = useT();
  const a = useAct();
  return <span className="inline-flex items-center gap-2">
    {verified && <span className="text-xs font-semibold text-brand">✔</span>}
    <button className={`${verified ? "btn-secondary" : "btn-primary"} min-h-[32px] px-2 py-1 text-xs`} disabled={a.busy}
      onClick={() => a.run(() => api(`/api/admin/agencies/${id}`, { body: { verified: !verified } }))}>{t(verified ? "agency.unverify" : "agency.verify")}</button>
    {a.err && <span role="alert" className="text-xs text-red-700">{a.err}</span>}</span>;
}
