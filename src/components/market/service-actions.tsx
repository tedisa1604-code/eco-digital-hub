"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
import { useT } from "@/i18n/client";

const msg = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

/** Client: say what is needed and send the order. Nothing is paid here. */
export function OrderForm({ id, price, currency }: { id: string; price: number; currency: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [fe, setFe] = useState<Record<string, string[]>>({});
  return (
    <form className="space-y-3" noValidate onSubmit={async (e) => {
      e.preventDefault(); const brief = new FormData(e.currentTarget).get("brief"); setBusy(true); setErr(null); setFe({});
      try { const r = await api<{ contract: { id: string } }>(`/api/services/${id}/order`, { body: { brief, price, currency } }); location.href = `/dashboard/contracts/${r.contract.id}`; }
      catch (er) { setErr(msg(er, t("common.networkError"))); if (er instanceof ApiError) setFe(er.fields ?? {}); setBusy(false); }
    }}>
      {err && <Alert>{err}</Alert>}
      <Field label={t("services.brief")} htmlFor="sv-brief" error={fe.brief?.[0]} hint={t("services.briefHint")} required><textarea id="sv-brief" name="brief" rows={5} maxLength={5000} className="input" required /></Field>
      <button className="btn-primary w-full" disabled={busy}>{busy ? t("common.sending") : t("services.order")}</button>
    </form>
  );
}

export function AdminServiceToggle({ id, removed }: { id: string; removed: boolean }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return <button type="button" className={removed ? "btn-secondary" : "btn-danger"} disabled={busy} onClick={async () => {
    setBusy(true); try { await api(`/api/admin/services/${id}`, { method: "PATCH", body: { removed: !removed } }); location.reload(); } catch { setBusy(false); }
  }}>{t(removed ? "services.adminRestore" : "services.adminRemove")}</button>;
}

/** Client's job page: invite a suggested freelancer with one tap. */
export function InviteOne({ jobId, freelancerId, name }: { jobId: string; freelancerId: string; name: string }) {
  const { t } = useT();
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle"); const [err, setErr] = useState<string | null>(null);
  if (state === "sent") return <span role="status" className="text-sm font-semibold text-brand">{t("talent.inviteSent")}</span>;
  return <div className="text-end"><button type="button" className="btn-secondary min-h-[36px] px-4 py-1 text-sm" aria-label={`${t("talent.invite")}: ${name}`} disabled={state === "busy"} onClick={async () => {
    setState("busy"); setErr(null);
    try { await api(`/api/jobs/${jobId}/invite`, { body: { freelancerId } }); setState("sent"); } catch (e) { setErr(msg(e, t("common.networkError"))); setState("idle"); }
  }}>{t("talent.invite")}</button>{err && <p role="alert" className="mt-1 text-xs text-red-700">{err}</p>}</div>;
}

type S = { id: string; title: string; description: string; categoryId: number; price: string; currency: string; deliveryDays: number; revisions: number; isActive: boolean; removed: boolean };
type Cat = { id: number; name: string };

function ServiceForm({ s, categories, feePct, onCancel }: { s?: S; categories: Cat[]; feePct: number; onCancel?: () => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [fe, setFe] = useState<Record<string, string[]>>({});
  const [price, setPrice] = useState(s ? String(Number(s.price)) : ""); const [cur, setCur] = useState(s?.currency ?? "ETB");
  const k = s?.id ?? "new", net = Number(price) > 0 ? Math.round(Number(price) * (100 - feePct)) / 100 : 0;
  return (
    <form className="space-y-4" noValidate onSubmit={async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)); setBusy(true); setErr(null); setFe({});
      try { await api(s ? `/api/me/services/${s.id}` : "/api/me/services", { method: s ? "PATCH" : "POST", body: v }); location.reload(); }
      catch (er) { setErr(msg(er, t("common.networkError"))); if (er instanceof ApiError) setFe(er.fields ?? {}); setBusy(false); }
    }}>
      {err && <Alert>{err}</Alert>}
      <Field label={t("services.fTitle")} htmlFor={`t-${k}`} error={fe.title?.[0]} hint={t("services.fTitleHint")} required><input id={`t-${k}`} name="title" defaultValue={s?.title} maxLength={120} className="input" required /></Field>
      <Field label={t("jobs.category")} htmlFor={`c-${k}`} error={fe.categoryId?.[0]} required><select id={`c-${k}`} name="categoryId" defaultValue={s?.categoryId ?? ""} className="input" required><option value="" disabled>—</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <Field label={t("services.whatYouGet")} htmlFor={`d-${k}`} error={fe.description?.[0]} hint={t("services.fDescHint")} required><textarea id={`d-${k}`} name="description" defaultValue={s?.description} rows={6} maxLength={5000} className="input" required /></Field>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("services.fPrice")} htmlFor={`p-${k}`} error={fe.price?.[0]} hint={net ? t("services.youGet", { amount: `${cur === "USD" ? "$" : "ETB "}${net.toLocaleString("en-US")}`, pct: feePct }) : undefined} required>
          <input id={`p-${k}`} name="price" type="number" min={1} step="0.01" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="input" required /></Field>
        <Field label={t("adminPay.currency")} htmlFor={`cu-${k}`}><select id={`cu-${k}`} name="currency" value={cur} onChange={(e) => setCur(e.target.value)} className="input"><option>ETB</option><option>USD</option></select></Field>
        <Field label={t("services.fDays")} htmlFor={`dd-${k}`} error={fe.deliveryDays?.[0]} required><input id={`dd-${k}`} name="deliveryDays" type="number" min={1} max={365} inputMode="numeric" defaultValue={s?.deliveryDays ?? 3} className="input" required /></Field>
        <Field label={t("services.revisionsLabel")} htmlFor={`r-${k}`} error={fe.revisions?.[0]} required><input id={`r-${k}`} name="revisions" type="number" min={0} max={20} inputMode="numeric" defaultValue={s?.revisions ?? 2} className="input" required /></Field>
      </div>
      <div className="flex flex-wrap gap-3"><button className="btn-primary" disabled={busy}>{busy ? t("common.saving") : t(s ? "common.save" : "services.publish")}</button>
        {onCancel && <button type="button" className="btn-secondary" onClick={onCancel}>{t("common.cancel")}</button>}</div>
    </form>
  );
}

export function ServiceManager({ items, categories, feePct }: { items: S[]; categories: Cat[]; feePct: number }) {
  const { t } = useT();
  const [edit, setEdit] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); location.reload(); } catch (e) { setErr(msg(e, t("common.networkError"))); } };
  return (
    <div className="space-y-6">
      {err && <Alert>{err}</Alert>}
      {items.length > 0 && <ul className="space-y-4">{items.map((s) => (
        <li key={s.id} className="card p-5">
          {edit === s.id ? <ServiceForm s={s} categories={categories} feePct={feePct} onCancel={() => setEdit(null)} /> : <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className="text-base"><a href={`/services/${s.id}`} className="text-navy">{s.title}</a></h2>
              {(s.removed || !s.isActive) && <span className="badge bg-slate-100 text-navy">{t(s.removed ? "services.removed" : "services.paused")}</span>}</div>
            <p className="mt-1 text-sm">{s.currency === "USD" ? "$" : "ETB "}{Number(s.price).toLocaleString("en-US")} · {t(s.deliveryDays === 1 ? "services.days_one" : "services.days_other", { n: s.deliveryDays })}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => setEdit(s.id)}>{t("common.edit")}</button>
              <button type="button" className="btn-secondary" onClick={() => run(() => api(`/api/me/services/${s.id}`, { method: "PATCH", body: { isActive: !s.isActive } }))}>{t(s.isActive ? "services.pause" : "services.resume")}</button>
              <button type="button" className="btn-danger" onClick={() => { if (confirm(t("services.deleteConfirm", { title: s.title }))) run(() => api(`/api/me/services/${s.id}`, { method: "DELETE" })); }}>{t("common.delete")}</button>
            </div></>}
        </li>))}</ul>}
      <section className="card p-5 sm:p-6" aria-labelledby="new-sv"><h2 id="new-sv" className="mb-4 text-lg">{t("services.addTitle")}</h2><ServiceForm categories={categories} feePct={feePct} /></section>
    </div>
  );
}
