"use client";
import { useRef, type ReactNode } from "react";
import { useT } from "@/i18n/client";

/** Floating "Filter" button on phones; opens the job filters as a sheet from the bottom. */
export function FilterSheet({ children }: { children: ReactNode }) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <div className="lg:hidden">
      <button type="button" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] end-4 z-30 flex h-12 items-center gap-2 rounded-full bg-[#fff] px-5 text-sm font-semibold text-[#102A43] shadow-xl">
        <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 8h5M14 8h7M3 16h9M18 16h3" /><circle cx="11" cy="8" r="2.5" /><circle cx="15" cy="16" r="2.5" /></svg>
        {t("common.filter")}
      </button>
      <dialog ref={ref} aria-label={t("jobs.filtersLabel")} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-canvas p-4 text-body backdrop:bg-black/60">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg">{t("jobs.filtersLabel")}</h2>
          <button type="button" onClick={() => ref.current?.close()} className="flex h-11 w-11 items-center justify-center rounded-full text-navy">
            <span className="sr-only">{t("common.close")}</span><span aria-hidden className="text-xl">✕</span></button>
        </div>
        {children}
      </dialog>
    </div>
  );
}
