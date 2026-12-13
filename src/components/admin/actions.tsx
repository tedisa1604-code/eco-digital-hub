"use client";
import { useState } from "react";
import { api } from "@/lib/client";

function useAct() {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await fn(); location.reload(); } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); setBusy(false); } };
  return { busy, err, run };
}

export function UserActions({ id, status, isFreelancer, verified, isSelf, emailVerified }: { id: string; status: string; isFreelancer: boolean; verified: boolean; isSelf: boolean; emailVerified: boolean }) {
  const a = useAct();
  return (<div className="flex flex-wrap gap-1.5">
    {a.err && <p role="alert" className="w-full text-xs text-red-700">{a.err}</p>}
    {!emailVerified && <button className="btn-primary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/users/${id}/verify-email`, { method: "POST" }))}>Verify email</button>}
    {!isSelf && status === "active" && <button className="btn-danger min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => {
      const reason = prompt("Reason for suspension (recorded in the audit log):"); if (reason === null) return;
      a.run(() => api(`/api/admin/users/${id}`, { method: "PATCH", body: { status: "suspended", reason } }));
    }}>Suspend</button>}
    {!isSelf && status !== "active" && <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/users/${id}`, { method: "PATCH", body: { status: "active" } }))}>Reactivate</button>}
    {!isSelf && status === "active" && <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => {
      if (confirm("Deactivate this account? The user will be signed out and cannot log in.")) a.run(() => api(`/api/admin/users/${id}`, { method: "PATCH", body: { status: "deactivated" } }));
    }}>Deactivate</button>}
    {isFreelancer && (verified
      ? <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => { const notes = prompt("Reason for removing verification:"); if (notes !== null) a.run(() => api(`/api/admin/users/${id}/verify`, { body: { approve: false, notes } })); }}>Unverify</button>
      : <button className="btn-primary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/users/${id}/verify`, { body: { approve: true } }))}>Verify profile</button>)}
  </div>);
}

export function JobModeration({ id, removed }: { id: string; removed: boolean }) {
  const a = useAct();
  return (<>{a.err && <p role="alert" className="text-xs text-red-700">{a.err}</p>}
    <button className={`${removed ? "btn-secondary" : "btn-danger"} min-h-[32px] px-2 py-1 text-xs`} disabled={a.busy} onClick={() => {
      const reason = prompt(removed ? "Reason for restoring:" : "Reason for removal (sent to the client):"); if (!reason || reason.length < 3) return;
      a.run(() => api(`/api/admin/jobs/${id}`, { body: { removed: !removed, reason } }));
    }}>{removed ? "Restore" : "Remove"}</button></>);
}

export function CategoryCreate() {
  const a = useAct();
  return (<form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); const name = new FormData(e.currentTarget).get("name"); a.run(() => api("/api/admin/categories", { body: { name } })); }}>
    <label htmlFor="cat-name" className="sr-only">New category name</label>
    <input id="cat-name" name="name" required minLength={2} maxLength={100} className="input" placeholder="New category name" />
    <button className="btn-primary shrink-0" disabled={a.busy}>Add category</button>
    {a.err && <p role="alert" className="text-sm text-red-700">{a.err}</p>}
  </form>);
}

export function CategoryRow({ id, name, isActive }: { id: number; name: string; isActive: boolean }) {
  const a = useAct();
  return (<div className="flex flex-wrap gap-1.5">
    <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => { const n = prompt("New name:", name); if (n && n !== name) a.run(() => api(`/api/admin/categories/${id}`, { method: "PATCH", body: { name: n } })); }}>Rename</button>
    <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/categories/${id}`, { method: "PATCH", body: { isActive: !isActive } }))}>{isActive ? "Hide" : "Show"}</button>
    {a.err && <p role="alert" className="text-xs text-red-700">{a.err}</p>}
  </div>);
}

export function FeeEditor({ id, percent, isActive }: { id: number; percent: string; isActive: boolean }) {
  const a = useAct();
  return (<form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); const v = Number(new FormData(e.currentTarget).get("pct")); a.run(() => api(`/api/admin/fees/${id}`, { method: "PATCH", body: { percent: v } })); }}>
    <label htmlFor={`fee-${id}`} className="sr-only">Percent</label>
    <input id={`fee-${id}`} name="pct" type="number" step="0.01" min="0" max="50" defaultValue={percent} className="input w-28" />%
    <button className="btn-primary min-h-[36px] py-1" disabled={a.busy}>Save</button>
    <button type="button" className="btn-secondary min-h-[36px] py-1" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/fees/${id}`, { method: "PATCH", body: { isActive: !isActive } }))}>{isActive ? "Disable" : "Enable"}</button>
    {a.err && <p role="alert" className="text-sm text-red-700">{a.err}</p>}
  </form>);
}

export function DisputeActions({ id, status }: { id: string; status: string }) {
  const a = useAct();
  if (["resolved", "closed"].includes(status)) return null;
  return (<form className="space-y-2" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    a.run(() => api(`/api/admin/disputes/${id}`, { body: { status: f.status, resolution: f.resolution || undefined, contractOutcome: f.contractOutcome || undefined } })); }}>
    {a.err && <p role="alert" className="text-sm text-red-700">{a.err}</p>}
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-sm">Decision<select name="status" className="input mt-1" defaultValue="resolved"><option value="under_review">Mark under review</option><option value="resolved">Resolve</option><option value="closed">Close without action</option></select></label>
      <label className="text-sm">Contract outcome<select name="contractOutcome" className="input mt-1" defaultValue=""><option value="">— choose —</option><option value="active">Continue the contract</option><option value="completed">Mark completed</option><option value="cancelled">Cancel the contract</option></select></label>
    </div>
    <label className="block text-sm">Resolution note (sent to both parties)<textarea name="resolution" rows={3} className="input mt-1" /></label>
    <button className="btn-primary min-h-[36px] py-1" disabled={a.busy}>Save decision</button>
  </form>);
}

export function ReviewModeration({ id, hidden }: { id: string; hidden: boolean }) {
  const a = useAct();
  return (<div className="flex flex-wrap gap-2">{a.err && <p role="alert" className="text-xs text-red-700">{a.err}</p>}
    {!hidden && <button className="btn-danger min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/reviews/${id}`, { body: { hidden: true } }))}>Hide review</button>}
    <button className="btn-secondary min-h-[32px] px-2 py-1 text-xs" disabled={a.busy} onClick={() => a.run(() => api(`/api/admin/reviews/${id}`, { body: { hidden: false } }))}>{hidden ? "Restore review" : "Keep review"}</button></div>);
}

export function TicketReply({ id, status }: { id: string; status: string }) {
  const a = useAct();
  return (<form className="space-y-2" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    a.run(() => api(`/api/admin/support/${id}`, { body: { status: f.status, reply: f.reply || undefined } })); }}>
    {a.err && <p role="alert" className="text-sm text-red-700">{a.err}</p>}
    <label className="block text-sm">Reply to user<textarea name="reply" rows={2} className="input mt-1" /></label>
    <div className="flex gap-2"><select aria-label="Ticket status" name="status" defaultValue={status === "open" ? "in_progress" : status} className="input w-48"><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select>
      <button className="btn-primary min-h-[36px] py-1" disabled={a.busy}>Save</button></div>
  </form>);
}
