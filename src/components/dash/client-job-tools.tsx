"use client";
import { useRef, useState } from "react";
import { api } from "@/lib/client";
import { formatMoney } from "@/lib/validators";
import { useT } from "@/i18n/client";
import { ScheduleInterview } from "@/components/dash/interviews";
import { Alert, Avatar, StatusBadge } from "@/components/ui";
import { MessageButton } from "./contract-actions";
import { TrustBadges, type TrustRep } from "@/components/trust-badges";

export function JobStatusControls({ jobId, status }: { jobId: string; status: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const opts: Record<string, [string, string][]> = {
    draft: [["open", t("clientJob.publish")]], open: [["paused", t("clientJob.pause")], ["closed", t("clientJob.close")], ["cancelled", t("clientJob.cancel")]],
    paused: [["open", t("clientJob.reopen")], ["closed", t("clientJob.close")], ["cancelled", t("clientJob.cancel")]], in_progress: [["closed", t("clientJob.close")]],
  };
  const act = async (s: string) => {
    if (s === "closed" && !confirm(t("clientJob.closeConfirm"))) return;
    if (s === "cancelled" && !confirm(t("clientJob.cancelConfirm"))) return;
    setBusy(true); setErr(null);
    try { await api(`/api/jobs/${jobId}/status`, { body: { status: s } }); location.reload(); } catch (e) { setErr(e instanceof Error ? e.message : t("common.failed")); setBusy(false); }
  };
  return (<div className="space-y-2">
    {err && <Alert>{err}</Alert>}
    <div className="flex flex-wrap gap-2">
      {opts[status]?.map(([s, label]) => <button key={s} type="button" disabled={busy} onClick={() => act(s)} className={s === "closed" ? "btn-danger" : s === "open" ? "btn-primary" : "btn-secondary"}>{label}</button>)}
      {status === "draft" && <button type="button" className="btn-danger" disabled={busy} onClick={async () => {
        if (!confirm(t("clientJob.deleteConfirm"))) return;
        setBusy(true); try { await api(`/api/jobs/${jobId}`, { method: "DELETE" }); location.href = "/dashboard/client/jobs"; } catch (e) { setErr(e instanceof Error ? e.message : t("common.failed")); setBusy(false); }
      }}>{t("clientJob.deleteDraft")}</button>}
    </div>
  </div>);
}

export function AttachmentManager({ jobId, items: init }: { jobId: string; items: { id: string; fileName: string; sizeBytes: number }[] }) {
  const { t } = useT();
  const [items, setItems] = useState(init); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (<div className="space-y-3">
    {err && <Alert>{err}</Alert>}
    {items.length > 0 && <ul className="space-y-1 text-sm">{items.map((a) => (
      <li key={a.id} className="flex items-center justify-between gap-2"><a href={`/api/files/job/${a.id}`} className="truncate text-brand">{a.fileName}</a>
        <button type="button" className="text-sm text-red-700 underline" onClick={async () => {
          try { await api(`/api/jobs/${jobId}/attachments?attachmentId=${a.id}`, { method: "DELETE" }); setItems(items.filter((x) => x.id !== a.id)); } catch (e) { setErr(e instanceof Error ? e.message : t("common.failed")); }
        }}>{t("common.remove")}<span className="sr-only"> {a.fileName}</span></button></li>))}</ul>}
    {items.length < 5 && <div>
      <label htmlFor="job-file" className="label">{t("clientJob.addAttachment")}</label>
      <input ref={input} id="job-file" type="file" accept=".png,.jpg,.jpeg,.webp,.pdf,.zip,.docx,.xlsx,.pptx" className="block w-full text-sm" disabled={busy}
        onChange={async (e) => {
          const file = e.target.files?.[0]; if (!file) return;
          const fd = new FormData(); fd.append("file", file); setBusy(true); setErr(null);
          try { const r = await api<{ attachment: { id: string; fileName: string; sizeBytes: number } }>(`/api/jobs/${jobId}/attachments`, { form: fd }); setItems([...items, r.attachment]); }
          catch (er) { setErr(er instanceof Error ? er.message : t("common.uploadFailed")); } finally { setBusy(false); if (input.current) input.current.value = ""; }
        }} />
      <p className="mt-1 text-xs text-slate-500">{t("clientJob.attachmentHint")}</p>
    </div>}
  </div>);
}

type P = { agency?: { id: string | null; name: string | null; verifiedAt: string | Date | null } | null; id: string; status: string; bidAmount: string; currency: string; deliveryDays: number; coverLetter: string; answers: string[]; createdAt: string;
  freelancer: { id: string; fullName: string; country: string | null; avatarUrl: string | null; title: string | null; headline?: string | null; verifiedAt: string | null }; rep?: TrustRep | null };

export function ProposalPipeline({ proposals, questions, jobId, hiring }: { proposals: P[]; questions: string[]; jobId: string; hiring: boolean }) {
  const { t } = useT();
  const [items, setItems] = useState(proposals); const [open, setOpen] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const [scheduling, setScheduling] = useState<string | null>(null);
  const shown = filter === "all" ? items : items.filter((p) => p.status === filter);
  const setStatus = async (id: string, status: string) => {
    if (status === "rejected" && !confirm(t("clientJob.declineConfirm"))) return;
    setErr(null);
    try { await api(`/api/proposals/${id}`, { method: "PATCH", body: { status } }); setItems(items.map((p) => (p.id === id ? { ...p, status } : p))); }
    catch (e) { setErr(e instanceof Error ? e.message : t("common.failed")); }
  };
  const expand = async (id: string) => {
    setOpen(open === id ? null : id);
    const p = items.find((x) => x.id === id);
    if (p?.status === "submitted") { await api(`/api/proposals/${id}`).catch(() => {}); setItems((xs) => xs.map((x) => (x.id === id ? { ...x, status: "viewed" } : x))); }
  };
  return (<div className="space-y-4">
    {err && <Alert>{err}</Alert>}
    <div role="group" aria-label={t("clientJob.filterProposals")} className="flex flex-wrap gap-2">
      {["all", "submitted", "viewed", "shortlisted", "interviewing", "rejected"].map((s) => (
        <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}
          className={`badge min-h-[32px] px-3 ${filter === s ? "bg-brand text-white" : "bg-white text-navy ring-1 ring-slate-300"}`}>
          {s === "all" ? t("clientJob.all") : t(`labels.proposalStatus.${s}`)} ({s === "all" ? items.length : items.filter((p) => p.status === s).length})
        </button>))}
    </div>
    {shown.length === 0 && <p className="text-sm">{t("clientJob.noProposalsHere")}</p>}
    <ul className="space-y-3">{shown.map((p) => (
      <li key={p.id} className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Avatar name={p.freelancer.fullName} url={p.freelancer.avatarUrl} />
            <div><a href={`/freelancers/${p.freelancer.id}`} className="font-semibold text-navy">{p.freelancer.fullName}</a>{p.freelancer.verifiedAt && <span className="badge ms-2 bg-brand-light text-brand-dark">{t("talent.verified")}</span>}
              <TrustBadges rep={p.rep} t={t} className="my-1" />
              <p className="text-sm">{p.freelancer.headline || p.freelancer.title} · {p.freelancer.country}</p>
              {p.agency?.id && <p className="text-xs"><span className="badge bg-gold/25 text-navy">{t("agency.badge")}</span> <a href={`/agencies/${p.agency.id}`} className="font-semibold text-brand">{p.agency.name}</a>{p.agency.verifiedAt && " ✔"}</p>}</div>
          </div>
          <div className="text-sm sm:text-end"><p className="font-semibold text-navy">{formatMoney(p.bidAmount, p.currency)} · {t("job.days", { n: p.deliveryDays })}</p>
            <StatusBadge status={p.status} label={t(`labels.proposalStatus.${p.status}`)} /></div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-secondary min-h-[36px] py-1" aria-expanded={open === p.id} onClick={() => expand(p.id)}>{open === p.id ? t("clientJob.hideDetails") : t("clientJob.viewProposal")}</button>
          {!["shortlisted", "interviewing", "rejected", "accepted", "withdrawn"].includes(p.status) && <button type="button" className="btn-secondary min-h-[36px] py-1" onClick={() => setStatus(p.id, "shortlisted")}>{t("clientJob.shortlist")}</button>}
          {!["rejected", "accepted", "withdrawn"].includes(p.status) && <button type="button" className="btn-secondary min-h-[36px] py-1" aria-expanded={scheduling === p.id} onClick={() => setScheduling(scheduling === p.id ? null : p.id)}>{t("interviews.schedule")}</button>}
          {hiring && !["rejected", "accepted", "withdrawn"].includes(p.status) && <a href={`/dashboard/client/proposals/${p.id}/hire`} className="btn-primary min-h-[36px] py-1 no-underline">{t("clientJob.hire")}</a>}
          {!["rejected", "accepted", "withdrawn"].includes(p.status) && <button type="button" className="btn-danger min-h-[36px] py-1" onClick={() => setStatus(p.id, "rejected")}>{t("clientJob.decline")}</button>}
          <MessageButton freelancerId={p.freelancer.id} jobId={jobId} />
        </div>
        {scheduling === p.id && <ScheduleInterview proposalId={p.id} onDone={() => location.assign("/dashboard/interviews")} onCancel={() => setScheduling(null)} />}
        {open === p.id && <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 text-sm">
          <div><h3 className="text-sm">{t("clientJob.coverLetter")}</h3><p className="mt-1 whitespace-pre-line">{p.coverLetter}</p></div>
          {questions.map((q, i) => <div key={i}><h3 className="text-sm">{q}</h3><p className="mt-1 whitespace-pre-line">{p.answers[i] || "—"}</p></div>)}
        </div>}
      </li>))}</ul>
  </div>);
}
