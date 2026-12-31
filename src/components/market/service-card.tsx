import Link from "next/link";
import { Avatar } from "@/components/ui";
import { formatMoney } from "@/lib/validators";
import type { ServiceCardData } from "@/lib/services";
import type { TFn } from "@/i18n/core";

export const daysText = (n: number, t: TFn) => t(n === 1 ? "services.days_one" : "services.days_other", { n });

/** One ready-made service: what it is, who does it, how fast and how much. */
export function ServiceCard({ s, t }: { s: ServiceCardData; t: TFn }) {
  return (
    <article className="card group relative flex h-full flex-col p-5 transition hover:border-brand">
      <div className="flex items-center gap-2 text-sm"><Avatar name={s.freelancer} url={s.avatarUrl} size={32} />
        <span className="min-w-0 truncate font-medium text-navy">{s.freelancer}</span>
        {s.verified && <span className="badge shrink-0 bg-brand-light text-brand-dark">{t("talent.verified")}</span>}</div>
      <h3 className="mt-3 text-base font-semibold leading-snug"><Link href={`/services/${s.id}`} className="line-clamp-3 text-navy no-underline after:absolute after:inset-0 group-hover:text-brand">{s.title}</Link></h3>
      <p className="mt-2 text-xs text-slate-600">{t("services.delivery")}: {daysText(s.deliveryDays, t)}{s.rating && <> · <span className="text-gold">★</span> {s.rating}</>}</p>
      <p className="mt-auto pt-4 text-lg font-semibold text-navy">{formatMoney(s.price, s.currency)}</p>
    </article>
  );
}
