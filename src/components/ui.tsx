import type { ReactNode } from "react";
import type { TFn } from "@/i18n/core";

export function Field({ label, htmlFor, error, hint, children, required }: {
  label: string; htmlFor: string; error?: string; hint?: string; children: ReactNode; required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">{label}{required && <span className="text-red-600" aria-hidden> *</span>}</label>
      {children}
      {hint && !error && <p id={`${htmlFor}-hint`} className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${htmlFor}-error`} role="alert" className="field-error">{error}</p>}
    </div>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info" | "warning"; children: ReactNode }) {
  const cls = { error: "border-red-200 bg-red-50 text-red-800", success: "border-brand/30 bg-brand-light text-brand-dark",
    info: "border-sky-200 bg-sky-50 text-sky-900", warning: "border-amber-200 bg-amber-50 text-amber-900" }[kind];
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

const STATUS_COLORS: Record<string, string> = {
  open: "bg-brand-light text-brand-dark", active: "bg-brand-light text-brand-dark", accepted: "bg-brand-light text-brand-dark",
  draft: "bg-slate-100 text-slate-700", paused: "bg-amber-100 text-amber-900", closed: "bg-slate-200 text-slate-700",
  submitted: "bg-sky-100 text-sky-900", viewed: "bg-indigo-100 text-indigo-900", shortlisted: "bg-gold/30 text-navy",
  interviewing: "bg-purple-100 text-purple-900", rejected: "bg-red-100 text-red-800", withdrawn: "bg-slate-100 text-slate-600",
  suspended: "bg-red-100 text-red-800", deactivated: "bg-slate-200 text-slate-700",
};
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <span className={`badge ${STATUS_COLORS[status] ?? "bg-slate-100 text-slate-700"}`}>{label ?? status.replace(/_/g, " ")}</span>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-navy">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <p className="font-semibold text-navy">{title}</p>
      {children && <div className="mt-2 max-w-md text-sm">{children}</div>}
    </div>
  );
}

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-light font-semibold text-brand-dark"
        style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials}</span>;
}

export function Pagination({ page, pages, href, t }: { page: number; pages: number; href: (p: number) => string; t: TFn }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={t("common.pagination")} className="mt-6 flex items-center justify-between gap-2">
      {page > 1 ? <a className="btn-secondary" href={href(page - 1)}>{t("common.previous")}</a> : <span />}
      <span className="text-sm">{t("common.pageOf", { page, pages })}</span>
      {page < pages ? <a className="btn-secondary" href={href(page + 1)}>{t("common.nextPage")}</a> : <span />}
    </nav>
  );
}

/** Relative time in the active language, e.g. "3 hours ago". */
export const timeAgo = (d: Date | string | null, t: TFn) => {
  if (!d) return "";
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return t("time.justNow");
  const units: [number, string][] = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"]];
  for (const [secs, unit] of units) if (s >= secs) { const n = Math.floor(s / secs); return t(`time.${unit}_${n === 1 ? "one" : "other"}`, { n }); }
  return "";
};
