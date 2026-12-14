"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/i18n/client";
import { Alert } from "@/components/ui";

export function SaveJobButton({ jobId, saved: initial }: { jobId: string; saved: boolean }) {
  const { t } = useT();
  const [saved, setSaved] = useState(initial); const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="btn-secondary w-full" aria-pressed={saved} disabled={busy} onClick={async () => {
      setBusy(true);
      try { await api(`/api/jobs/${jobId}/save`, { method: saved ? "DELETE" : "POST" }); setSaved(!saved); } finally { setBusy(false); }
    }}>{saved ? t("jobs.saved") : t("jobs.save")}</button>
  );
}

export function WithdrawButton({ proposalId }: { proposalId: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  return (<>
    {err && <Alert>{err}</Alert>}
    <button type="button" className="btn-danger" disabled={busy} onClick={async () => {
      if (!confirm(t("job.withdrawConfirm"))) return;
      setBusy(true); try { await api(`/api/proposals/${proposalId}/withdraw`, { method: "POST" }); location.reload(); }
      catch (e) { setErr(e instanceof Error ? e.message : t("common.failed")); setBusy(false); }
    }}>{busy ? t("job.withdrawing") : t("job.withdraw")}</button>
  </>);
}
