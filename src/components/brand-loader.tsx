/**
 * Branded loading animation: the logo leaf draws itself inside a pulsing tile, with a gold sweep bar.
 * Shown while a page is loading (route loading.tsx files). Calm and short; it holds still for people who prefer less motion.
 */
export function BrandLoader({ label, full = false }: { label: string; full?: boolean }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-5 ${full ? "min-h-[70vh]" : "min-h-[45vh]"}`}>
      <svg width="72" height="72" viewBox="0 0 32 32" aria-hidden className="edh-tile">
        <rect width="32" height="32" rx="8" fill="#087C69" />
        <path className="edh-leaf" d="M9 21c0-7 5-11 14-12-1 8-5 13-12 13" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" pathLength={1} />
        <path className="edh-stem" d="M9 23l7-7" stroke="#E9B44C" strokeWidth="2.2" strokeLinecap="round" pathLength={1} />
      </svg>
      <div className="edh-bar h-1.5 w-40 overflow-hidden rounded-full bg-brand-light" aria-hidden><span className="block h-full w-1/3 rounded-full bg-gold" /></div>
      <p className="text-sm font-medium text-navy">{label}</p>
    </div>
  );
}
