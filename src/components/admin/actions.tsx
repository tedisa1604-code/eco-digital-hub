"use client";
import { useState } from "react";
import { api } from "@/lib/client";

function useAct() {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await fn(); location.reload(); } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); setBusy(false); } };
  return { busy, err, run };
}

export function UserActions({ id, status, isFreelancer, verified, isSelf }: { id: string; status: string; isFreelancer: boolean; verified: boolean; isSelf: boolean }) {
  const a = useAct();
  return (<div className="flex flex-wrap gap-1.5">
    {a.err && <p role="alert" className="w-full text-xs text-red-700">{a.err}</p>}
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
