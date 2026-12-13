"use client";
import { useState } from "react";
import { api } from "@/lib/client";
export function LogoutButton({ className = "btn-secondary" }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className={className} disabled={busy}
      onClick={async () => { setBusy(true); await api("/api/auth/logout", { method: "POST" }).catch(() => {}); window.location.href = "/"; }}>
      {busy ? "Logging out…" : "Log out"}
    </button>
  );
}
