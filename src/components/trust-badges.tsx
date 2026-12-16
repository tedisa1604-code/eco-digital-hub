/** Trust signals beside a freelancer's name. Works in server and client components: pass the page's translate function. */
export type TrustRep = { jss: number | null; topRated: boolean; idVerified: boolean; phoneVerified: boolean };
type T = (key: string, vars?: Record<string, string | number>) => string;

export function TrustBadges({ rep, t, showJss = true, className = "" }: { rep?: TrustRep | null; t: T; showJss?: boolean; className?: string }) {
  if (!rep) return null;
  const items: { key: string; label: string; cls: string; icon: "star" | "id" | "phone" | "chart" }[] = [];
  if (rep.topRated) items.push({ key: "top", label: t("trustBadges.topRated"), cls: "bg-gold/25 text-navy", icon: "star" });
  if (showJss && rep.jss != null) items.push({ key: "jss", label: t("trustBadges.jss", { n: rep.jss }), cls: "bg-brand-light text-brand-dark", icon: "chart" });
  if (rep.idVerified) items.push({ key: "id", label: t("trustBadges.idVerified"), cls: "bg-slate-100 text-navy", icon: "id" });
  if (rep.phoneVerified) items.push({ key: "phone", label: t("trustBadges.phoneVerified"), cls: "bg-slate-100 text-navy", icon: "phone" });
  if (!items.length) return null;
  return (
    <ul className={`flex flex-wrap gap-1.5 ${className}`} aria-label={t("trustBadges.label")}>
      {items.map((b) => (
        <li key={b.key} className={`badge inline-flex items-center gap-1 ${b.cls}`}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {b.icon === "star" && <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />}
            {b.icon === "chart" && <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />}
            {b.icon === "id" && <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="12" r="2.2" /><path d="M14 10h4M14 14h4" /></>}
            {b.icon === "phone" && <><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18h2" /></>}
          </svg>
          {b.label}
        </li>))}
    </ul>
  );
}
