"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";

/** Share a public page on Telegram, WhatsApp, Facebook, LinkedIn or by copying the link. No tracking scripts are loaded.
 *  `base` (https://…) comes from the server: links worked out in the browser are not applied to a page the server already drew. */
export function ShareButtons({ base, path, text }: { base: string; path: string; text: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const url = `${base}${path}`;
  const u = encodeURIComponent(url), m = encodeURIComponent(text);
  const links = [
    ["Telegram", `https://t.me/share/url?url=${u}&text=${m}`],
    ["WhatsApp", `https://wa.me/?text=${m}%20${u}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
  ] as const;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={t("share.label")}>
      <span className="text-sm font-semibold text-navy">{t("share.label")}</span>
      {links.map(([name, href]) => <a key={name} href={href} target="_blank" rel="noopener noreferrer" className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-navy no-underline hover:border-brand hover:text-brand">{name}</a>)}
      <button type="button" className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-navy hover:border-brand hover:text-brand"
        onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } }}>
        {copied ? t("share.copied") : t("share.copy")}</button>
    </div>
  );
}
