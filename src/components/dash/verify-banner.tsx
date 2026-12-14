"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/i18n/client";
export function VerifyBanner() {
  const { t } = useT();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "err">("idle"); const [msg, setMsg] = useState("");
  return (
    <div role="status" className="mb-6 flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
      <p><strong>{t("verifyBanner.title")}</strong> {t("verifyBanner.body")} {state === "sent" && t("verifyBanner.sent")}{state === "err" && msg}</p>
      <button type="button" className="btn-secondary shrink-0" disabled={state === "busy" || state === "sent"} onClick={async () => {
        setState("busy"); try { await api("/api/auth/resend-verification", { method: "POST" }); setState("sent"); } catch (e) { setMsg(e instanceof Error ? e.message : t("common.failed")); setState("err"); }
      }}>{state === "busy" ? t("common.sending") : t("verifyBanner.resend")}</button>
    </div>
  );
}
