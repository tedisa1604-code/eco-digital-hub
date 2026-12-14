"use client";
import { useEffect, useState } from "react";

/**
 * Branded loading animation: the leaf logo draws itself in a breathing tile while three "hub" dots
 * (green, gold, navy) orbit it, with a sweeping progress bar. The message changes during longer waits so
 * people know the page is still coming. Holds still for people who prefer less motion.
 */
export function BrandLoader({ labels, full = false }: { labels: [string, string, string]; full?: boolean }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const a = setTimeout(() => setStep(1), 4000), b = setTimeout(() => setStep(2), 12000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return (
    <div role="status" aria-live="polite" className={`edh-loader flex flex-col items-center justify-center gap-6 px-6 text-center ${full ? "min-h-[70vh]" : ""}`}>
      <div className="relative h-36 w-36" aria-hidden>
        <svg viewBox="0 0 144 144" className="absolute inset-0 h-full w-full">
          <circle cx="72" cy="72" r="62" fill="none" stroke="#DDF5ED" strokeWidth="2" />
          <circle className="edh-arc" cx="72" cy="72" r="62" fill="none" stroke="#087C69" strokeWidth="2.5" strokeLinecap="round" pathLength={100} />
        </svg>
        <div className="edh-orbit absolute inset-0">
          <span className="absolute left-1/2 top-[3px] h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-brand shadow" />
          <span className="absolute bottom-[18px] left-[13px] h-3 w-3 rounded-full bg-gold shadow" />
          <span className="absolute bottom-[18px] right-[13px] h-2.5 w-2.5 rounded-full bg-navy shadow" />
        </div>
        <svg width="72" height="72" viewBox="0 0 32 32" className="edh-tile absolute left-1/2 top-1/2 -ml-9 -mt-9 drop-shadow-md">
          <rect width="32" height="32" rx="8" fill="#087C69" />
          <path className="edh-leaf" d="M9 21c0-7 5-11 14-12-1 8-5 13-12 13" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" pathLength={1} />
          <path className="edh-stem" d="M9 23l7-7" stroke="#E9B44C" strokeWidth="2.2" strokeLinecap="round" pathLength={1} />
        </svg>
      </div>
      <div className="flex flex-col items-center gap-3">
        <p className="text-lg font-bold tracking-tight text-navy">Eco<span className="text-brand">Digital</span>Hub</p>
        <div className="edh-bar h-1.5 w-48 overflow-hidden rounded-full bg-brand-light" aria-hidden><span className="block h-full w-1/3 rounded-full bg-gradient-to-r from-brand to-gold" /></div>
        <p key={step} className="edh-msg max-w-xs text-sm font-medium text-slate-600">{labels[step]}</p>
      </div>
    </div>
  );
}
