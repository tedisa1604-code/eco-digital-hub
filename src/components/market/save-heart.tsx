"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/i18n/client";
export function SaveHeart({ jobId, saved: init }: { jobId: string; saved: boolean }) {
  const { t } = useT();
  const [saved, setSaved] = useState(init); const [busy, setBusy] = useState(false);
  return (
    <button type="button" aria-pressed={saved} disabled={busy} title={saved ? t("jobs.unsaveJob") : t("jobs.saveJob")}
      onClick={async () => { setBusy(true); try { await api(`/api/jobs/${jobId}/save`, { method: saved ? "DELETE" : "POST" }); setSaved(!saved); } finally { setBusy(false); } }}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-brand hover:border-brand">
      <span className="sr-only">{saved ? t("jobs.unsaveJob") : t("jobs.saveJob")}</span>
      <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 10-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 000-7.8z" /></svg>
    </button>
  );
}
