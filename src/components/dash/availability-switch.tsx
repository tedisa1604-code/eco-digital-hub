"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/i18n/client";

const KEY = "edh_last_availability";

/** "Open to work" switch in the phone top bar. Switching back on restores the availability chosen before. */
export function AvailabilitySwitch({ value }: { value: string }) {
  const { t } = useT();
  const [now, setNow] = useState(value);
  const [busy, setBusy] = useState(false);
  const on = now !== "unavailable";
  async function toggle() {
    let next = "unavailable";
    if (on) { try { localStorage.setItem(KEY, now); } catch { /* storage blocked */ } }
    else {
      next = "as_needed";
      try { const last = localStorage.getItem(KEY); if (last && ["full_time", "part_time", "as_needed"].includes(last)) next = last; } catch { /* storage blocked */ }
    }
    setBusy(true);
    try { await api("/api/me/freelancer-profile", { method: "PATCH", body: { availability: next } }); setNow(next); }
    catch { /* the switch stays where it was */ } finally { setBusy(false); }
  }
  return (
    <button type="button" role="switch" aria-checked={on} disabled={busy} onClick={toggle} aria-label={t("trust.b_openToWork")}
      className="flex min-h-[44px] min-w-0 items-center gap-2 text-xs font-medium text-navy disabled:opacity-60">
      <span aria-hidden className="truncate">{on ? t("trust.b_openToWork") : t("labels.availability.unavailable")}</span>
      <span aria-hidden className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${on ? "justify-end bg-brand" : "justify-start bg-slate-500"}`}><span className="h-5 w-5 rounded-full bg-[#fff]" /></span>
    </button>
  );
}
