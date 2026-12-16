"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
import { useT } from "@/i18n/client";

type Profile = { name?: string; tagline?: string | null; description?: string | null; website?: string | null; country?: string | null; city?: string | null };
function useRun() {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [fe, setFe] = useState<Record<string, string[]>>({});
  const run = async (fn: () => Promise<unknown>, reload = true) => { setBusy(true); setErr(null); setFe({});
    try { await fn(); if (reload) location.reload(); } catch (e) { if (e instanceof ApiError) { setErr(e.message); setFe(e.fields ?? {}); } else setErr(t("common.failed")); } finally { setBusy(false); } };
  return { busy, err, fe, run };
}

/** Create (no id) or edit the agency profile. */
export function AgencyForm({ initial = {}, editing = false }: { initial?: Profile; editing?: boolean }) {
  const { t } = useT(); const r = useRun();
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget);
      const b = Object.fromEntries(["name", "tagline", "description", "website", "country", "city"].map((k) => [k, String(f.get(k) ?? "")]));
      r.run(() => api(editing ? "/api/agencies/mine" : "/api/agencies", { method: editing ? "PATCH" : "POST", body: b })); }}>
      {r.err && <Alert>{r.err}</Alert>}
      <Field label={t("agency.name")} htmlFor="ag-name" error={r.fe.name?.[0]} required><input id="ag-name" name="name" defaultValue={initial.name} required maxLength={120} className="input" /></Field>
      <Field label={t("agency.tagline")} htmlFor="ag-tag" hint={t("agency.taglineHint")}><input id="ag-tag" name="tagline" defaultValue={initial.tagline ?? ""} maxLength={160} className="input" /></Field>
      <Field label={t("agency.description")} htmlFor="ag-desc"><textarea id="ag-desc" name="description" defaultValue={initial.description ?? ""} rows={5} maxLength={5000} className="input" /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("agency.website")} htmlFor="ag-web" error={r.fe.website?.[0]}><input id="ag-web" name="website" type="url" defaultValue={initial.website ?? ""} placeholder="https://" className="input" /></Field>
        <Field label={t("agency.city")} htmlFor="ag-city"><input id="ag-city" name="city" defaultValue={initial.city ?? ""} className="input" /></Field>
        <Field label={t("agency.country")} htmlFor="ag-country"><input id="ag-country" name="country" defaultValue={initial.country ?? "Ethiopia"} className="input" /></Field>
      </div>
      {editing && <p className="text-xs text-slate-500">{t("agency.renameNote")}</p>}
      <button className="btn-primary" disabled={r.busy}>{t(editing ? "common.save" : "agency.create")}</button>
    </form>);
}

export function InviteMember({ isOwner }: { isOwner: boolean }) {
  const { t } = useT(); const r = useRun(); const [sent, setSent] = useState(false);
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const form = e.currentTarget;
      r.run(async () => { await api("/api/agencies/mine/invites", { body: { email: f.get("email"), role: f.get("role") ?? "member" } }); setSent(true); form.reset(); }, false); }}>
      <label className="min-w-[14rem] flex-1 text-sm font-medium">{t("agency.inviteEmail")}<input name="email" type="email" required className="input mt-1" placeholder="name@example.com" /></label>
      {isOwner && <label className="text-sm font-medium">{t("agency.role")}<select name="role" className="input mt-1 w-auto"><option value="member">{t("agency.r_member")}</option><option value="manager">{t("agency.r_manager")}</option></select></label>}
      <button className="btn-primary" disabled={r.busy}>{t("agency.invite")}</button>
      {sent && <p role="status" className="w-full text-sm text-brand-dark">{t("agency.inviteSent")}</p>}
      {r.err && <p role="alert" className="w-full text-sm text-red-700">{r.err}</p>}
      <p className="w-full text-xs text-slate-500">{t("agency.inviteHint")}</p>
    </form>);
}

export function MemberActions({ userId, role, status, isOwner }: { userId: string; role: string; status: string; isOwner: boolean }) {
  const { t } = useT(); const r = useRun();
  return (<div className="flex flex-wrap items-center gap-2">
    {isOwner && status === "active" && <select aria-label={t("agency.role")} defaultValue={role} disabled={r.busy} className="input min-h-[32px] w-auto py-1 text-xs"
      onChange={(e) => r.run(() => api(`/api/agencies/mine/members/${userId}`, { body: { action: "role", role: e.target.value } }))}>
      <option value="member">{t("agency.r_member")}</option><option value="manager">{t("agency.r_manager")}</option></select>}
    <button type="button" className="text-xs font-semibold text-red-700 underline" disabled={r.busy} onClick={() => { if (confirm(t(status === "invited" ? "agency.cancelInviteConfirm" : "agency.removeConfirm"))) r.run(() => api(`/api/agencies/mine/members/${userId}`, { body: { action: "remove" } })); }}>
      {t(status === "invited" ? "agency.cancelInvite" : "agency.remove")}</button>
    {r.err && <span role="alert" className="text-xs text-red-700">{r.err}</span>}
  </div>);
}

export function InvitationAnswer({ agencyId }: { agencyId: string }) {
  const { t } = useT(); const r = useRun();
  return (<div className="flex flex-wrap gap-2">
    <button className="btn-primary" disabled={r.busy} onClick={() => r.run(() => api(`/api/agencies/invites/${agencyId}`, { body: { accept: true } }))}>{t("agency.accept")}</button>
    <button className="btn-secondary" disabled={r.busy} onClick={() => r.run(() => api(`/api/agencies/invites/${agencyId}`, { body: { accept: false } }))}>{t("agency.decline")}</button>
    {r.err && <p role="alert" className="w-full text-sm text-red-700">{r.err}</p>}
  </div>);
}

export function LeaveOrClose({ owner }: { owner: boolean }) {
  const { t } = useT(); const r = useRun();
  return (<div><button type="button" className="btn-danger" disabled={r.busy} onClick={() => {
    if (confirm(t(owner ? "agency.closeConfirm" : "agency.leaveConfirm"))) r.run(() => owner ? api("/api/agencies/mine", { method: "DELETE" }) : api("/api/agencies/leave", { method: "POST" }));
  }}>{t(owner ? "agency.close" : "agency.leave")}</button>{r.err && <p role="alert" className="mt-2 text-sm text-red-700">{r.err}</p>}</div>);
}

export function AssignWork({ contractId, assignedTo, members }: { contractId: string; assignedTo: string | null; members: { userId: string; name: string }[] }) {
  const { t } = useT(); const r = useRun();
  return (<span className="inline-flex items-center gap-2">
    <select aria-label={t("agency.assignTo")} defaultValue={assignedTo ?? ""} disabled={r.busy} className="input min-h-[32px] w-auto py-1 text-xs"
      onChange={(e) => r.run(() => api(`/api/contracts/${contractId}/assign`, { body: { userId: e.target.value || null } }))}>
      <option value="">{t("agency.unassigned")}</option>{members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}</select>
    {r.err && <span role="alert" className="text-xs text-red-700">{r.err}</span>}
  </span>);
}
