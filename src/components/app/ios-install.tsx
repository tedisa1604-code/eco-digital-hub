"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/i18n/client";
import { iosPlace, type IosPlace } from "@/lib/ios";

export function useIosPlace() {
  const [place, setPlace] = useState<IosPlace | null>(null);
  useEffect(() => { setPlace(iosPlace(navigator.userAgent, navigator.maxTouchPoints)); }, []);
  return place;
}

const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const ShareIcon = () => <svg {...svg} className="h-7 w-7"><path d="M12 15V3M8 6.5 12 2.5l4 4M8 10H6v11h12V10h-2" /></svg>;
const MoreIcon = () => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="h-7 w-7"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>;
const PlusIcon = () => <svg {...svg} className="h-7 w-7"><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v8M8 12h8" /></svg>;
const CheckIcon = () => <svg {...svg} strokeWidth={2.4} className="h-7 w-7"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;

function Step({ n, icon, children }: { n: number; icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-[#F6F8FA] p-3">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#fff] text-[#0A6CDB]">{icon}</span>
      <span className="text-base font-medium text-[#102A43]">{n}. {children}</span>
    </li>
  );
}

/** Apple lets no website install an app by itself, so this button opens a picture guide with an arrow to Safari's own button. */
export function IosInstall({ place, label, className }: { place: IosPlace; label: string; className: string }) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const close = () => ref.current?.close();
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${location.origin}/app`); setCopied(true); } catch { /* the address is shown below */ }
  };
  const arrow = place === "bottom" ? "bottom-2 left-1/2 -translate-x-1/2" : place === "more" ? "bottom-2 right-5" : place === "top" ? "right-16 top-2 rotate-180" : null;
  return (
    <>
      <button type="button" aria-haspopup="dialog" className={className} onClick={() => ref.current?.showModal()}>{label}</button>
      <dialog ref={ref} aria-label={t("pwa.iosInstall")} onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-start backdrop:bg-[#0B1F33]/80">
        <div className={`pointer-events-none flex h-full flex-col px-3 ${place === "top" ? "justify-start pt-24" : "justify-end"} ${arrow && place !== "top" ? "pb-24" : "pb-4"}`}>
          <div className="pointer-events-auto mx-auto max-h-full w-full max-w-md overflow-y-auto rounded-3xl bg-[#fff] p-5 shadow-2xl">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/apple-touch-icon.png" alt="" width={48} height={48} className="h-12 w-12 rounded-xl" />
              <h2 className="min-w-0 flex-1 text-lg text-[#102A43]">{t(place === "inapp" ? "pwa.iosOpenSafari" : "pwa.iosInstall")}</h2>
              <button type="button" aria-label={t("common.close")} onClick={close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-[#475569]">✕</button>
            </div>
            {place === "inapp" ? (
              <div className="mt-3 space-y-3 text-[#475569]">
                <p>{t("pwa.iosInApp")}</p>
                <p dir="ltr" className="select-all rounded-xl bg-[#F6F8FA] p-3 text-center font-semibold text-[#102A43]">ecodigitalhub.com/app</p>
                <button type="button" onClick={copy} className="btn w-full bg-[#087C69] text-[#fff]">{copied ? t("share.copied") : t("share.copy")}</button>
              </div>
            ) : (
              <ol className="mt-4 space-y-2">
                <Step n={1} icon={place === "more" ? <MoreIcon /> : <ShareIcon />}>{t(place === "more" ? "pwa.iosTapMore" : "pwa.iosTapShare")}</Step>
                <Step n={2} icon={<PlusIcon />}>{t("pwa.iosTapAdd")}</Step>
                <Step n={3} icon={<CheckIcon />}>{t("pwa.iosTapConfirm")}</Step>
              </ol>
            )}
          </div>
        </div>
        {arrow && (
          <div aria-hidden className={`pointer-events-none fixed ${arrow}`}>
            <svg viewBox="0 0 48 64" className="h-20 w-14 text-[#E9B44C] motion-safe:animate-bounce" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"><path d="M24 6v50M6 38l18 18 18-18" /></svg>
          </div>
        )}
      </dialog>
    </>
  );
}
