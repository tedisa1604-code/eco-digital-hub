"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/i18n/client";
export function LogoutButton({ className = "btn-secondary" }: { className?: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className={`${className} whitespace-nowrap`} disabled={busy}
      onClick={async () => { setBusy(true); await api("/api/auth/logout", { method: "POST" }).catch(() => {}); window.location.href = "/"; }}>
      {busy ? t("common.loggingOut") : t("common.logOut")}
    </button>
  );
}
