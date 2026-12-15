export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap [overflow-wrap:normal]">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#087C69" />
        <path d="M9 21c0-7 5-11 14-12-1 8-5 13-12 13" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M9 23l7-7" stroke="#E9B44C" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className={`text-base font-bold tracking-tight min-[380px]:text-lg ${light ? "text-white" : "text-navy"}`}>
        Eco<span className={light ? "text-[#5FD3B8]" : "text-brand"}>Digital</span>Hub
      </span>
    </span>
  );
}
