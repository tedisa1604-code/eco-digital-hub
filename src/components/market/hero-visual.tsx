import { getT } from "@/i18n/server";

/**
 * Original illustration for the right side of the home hero: a freelancer profile card with the
 * "Open to work" frame, a job-match alert and a verified payment, around an orbiting "hub".
 * Decorative: the same messages are in the page itself, so screen readers skip it.
 */
export async function HeroVisual() {
  const t = await getT();
  const c = 60, r = 53, pt = (deg: number) => `${(c + r * Math.cos((deg * Math.PI) / 180)).toFixed(2)} ${(c + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`;
  const arc = `M ${pt(200)} A ${r} ${r} 0 1 0 ${pt(-20)}`;
  return (
    <div aria-hidden className="relative mx-auto hidden h-[520px] w-full max-w-[500px] select-none lg:block">
      {/* Orbit rings with moving dots */}
      <svg viewBox="0 0 480 500" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full">
        <circle cx="240" cy="250" r="205" fill="none" stroke="rgba(255,255,255,.10)" strokeDasharray="3 9" />
        <circle cx="240" cy="250" r="150" fill="none" stroke="rgba(95,211,184,.22)" />
        <g className="edh-orbit" style={{ transformOrigin: "240px 250px" }}>
          <circle cx="240" cy="45" r="6" fill="#E9B44C" />
          <circle cx="445" cy="250" r="4" fill="#5FD3B8" />
          <circle cx="95" cy="395" r="5" fill="#fff" opacity=".7" />
        </g>
        <g className="edh-orbit-rev" style={{ transformOrigin: "240px 250px" }}>
          <circle cx="240" cy="400" r="5" fill="#E9B44C" opacity=".85" />
          <circle cx="96" cy="210" r="4" fill="#5FD3B8" />
        </g>
      </svg>

      {/* Profile card */}
      <div className="edh-float absolute left-1/2 top-1/2 w-72 -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 text-center text-navy shadow-2xl">
        <svg viewBox="0 0 120 120" className="mx-auto h-36 w-36">
          <defs><clipPath id="hv-clip"><circle cx="60" cy="60" r="46" /></clipPath></defs>
          <circle cx="60" cy="60" r="46" fill="#DDF5ED" />
          <g clipPath="url(#hv-clip)">
            <path d="M22 118c2-24 18-36 38-36s36 12 38 36z" fill="#087C69" />
            <path d="M50 78h20v10a10 10 0 0 1-20 0z" fill="#8D5A3B" />
            <ellipse cx="60" cy="56" rx="17" ry="20" fill="#A0673F" />
            <path d="M41 54c-2-17 8-27 20-27s22 9 19 27c-3-8-9-13-19-13s-17 5-20 13z" fill="#1B1B1F" />
            <circle cx="39" cy="44" r="9" fill="#1B1B1F" /><circle cx="81" cy="44" r="9" fill="#1B1B1F" />
            <circle cx="49" cy="33" r="10" fill="#1B1B1F" /><circle cx="71" cy="33" r="10" fill="#1B1B1F" /><circle cx="60" cy="29" r="11" fill="#1B1B1F" />
            <path d="M53 66q7 5 14 0" stroke="#5A321C" strokeWidth="2" fill="none" strokeLinecap="round" />
            <circle cx="53" cy="56" r="2" fill="#2B1A10" /><circle cx="67" cy="56" r="2" fill="#2B1A10" />
          </g>
          <path id="hv-arc" d={arc} fill="none" stroke="#087C69" strokeWidth="13" strokeLinecap="round" />
          <text fill="#fff" fontSize="7.5" fontWeight="700" letterSpacing=".06em" textAnchor="middle" dominantBaseline="central">
            <textPath href="#hv-arc" startOffset="50%">{t("talent.openToWork")}</textPath>
          </text>
        </svg>
        <p className="mt-2 text-lg font-semibold">{t("heroArt.role")}</p>
        <p className="text-xs text-slate-500">{t("heroArt.location")}</p>
        <p className="mt-2 text-sm font-semibold text-[#B7791F]">★★★★★ <span className="text-navy">5.0</span></p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {["Logo", "Branding", "Figma"].map((s) => <span key={s} className="rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-medium text-brand-dark">{s}</span>)}
        </div>
      </div>

      {/* Job match alert */}
      <div className="edh-float-slow absolute left-0 top-10 flex w-64 items-center gap-3 rounded-xl bg-white/95 p-3 text-navy shadow-xl">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gold/25 text-lg">🔔</span>
        <span className="min-w-0 text-left"><span className="block text-sm font-semibold">{t("heroArt.match")}</span>
          <span className="block truncate text-xs text-slate-500">{t("heroArt.matchSub")}</span></span>
      </div>

      {/* Payment verified */}
      <div className="edh-float absolute bottom-10 right-0 flex w-64 items-center gap-3 rounded-xl bg-white/95 p-3 text-navy shadow-xl" style={{ animationDelay: "1.2s" }}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-white">
          <svg viewBox="0 0 20 20" className="h-5 w-5"><path d="M5 10.5l3.2 3.2L15 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <span className="min-w-0 text-left"><span className="block text-sm font-semibold">{t("heroArt.paid")}</span>
          <span className="block truncate text-xs text-slate-500">{t("heroArt.paidSub")}</span></span>
      </div>

      {/* Review chip */}
      <div className="edh-float-slow absolute right-6 top-16 rounded-full bg-navy/80 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/20 backdrop-blur" style={{ animationDelay: ".6s" }}>
        <span className="text-gold">★</span> {t("heroArt.review")}
      </div>
    </div>
  );
}
