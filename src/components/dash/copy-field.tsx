"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";

/** Read-only text with a Copy button (falls back to selecting the text when the clipboard is blocked). */
export function CopyField({ value, label }: { value: string; label: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <label htmlFor="copy-field" className="mb-1 block text-sm font-semibold text-white">{label}</label>
      <div className="flex gap-2">
        <input id="copy-field" readOnly value={value} className="input min-w-0 flex-1 font-mono text-sm" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn-gold shrink-0" onClick={async () => {
          try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }
          catch { (document.getElementById("copy-field") as HTMLInputElement | null)?.select(); }
        }}>{copied ? t("share.copied") : t("share.copy")}</button>
      </div>
    </div>
  );
}
