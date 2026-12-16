import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("trust.title"), description: t("trust.lead"), alternates: { canonical: "/trust" } };
}

const BADGES = [
  ["paymentVerified", "✔", "text-brand"],
  ["emailVerified", "✉", "text-navy"],
  ["verifiedFreelancer", "✓", "text-brand"],
  ["idVerified", "ID", "text-navy text-xs font-bold"],
  ["phoneVerified", "☎", "text-navy"],
  ["jss", "%", "text-brand font-bold"],
  ["topRated", "★", "text-[#B7791F]"],
  ["openToWork", "●", "text-brand"],
  ["reviews", "★", "text-[#B7791F]"],
] as const;

/** What each badge on Eco Digital Hub means, how we check it, and how members can protect themselves. */
export default async function TrustPage() {
  const t = await getT();
  return (
    <div className="container-page max-w-4xl py-14">
      <p className="badge bg-brand-light text-brand-dark">{t("trust.badge")}</p>
      <h1 className="mt-3 text-4xl font-bold">{t("trust.title")}</h1>
      <p className="mt-4 text-lg">{t("trust.lead")}</p>

      <h2 className="mt-10 text-2xl">{t("trust.badgesTitle")}</h2>
      <ul className="mt-4 space-y-3">{BADGES.map(([k, icon, color]) => (
        <li key={k} className="card flex gap-4 p-5">
          <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-canvas text-lg ${color}`}>{icon}</span>
          <div><h3 className="text-base font-semibold text-navy">{t(`trust.b_${k}`)}</h3>
            <p className="mt-1 text-sm">{t(`trust.b_${k}Body`)}</p></div>
        </li>))}</ul>
      <p className="mt-3 text-sm text-slate-600">{t("trust.diaryNote")}</p>

      <h2 className="mt-10 text-2xl">{t("trust.protectTitle")}</h2>
      <ul className="mt-4 list-disc space-y-2 ps-6 text-sm">
        {(["p1", "p2", "p3", "p4", "p5"] as const).map((k) => <li key={k}>{t(`trust.${k}`)}</li>)}
      </ul>

      <h2 className="mt-10 text-2xl">{t("trust.reportTitle")}</h2>
      <p className="mt-3 text-sm">{t("trust.reportBody")}</p>
      <p className="mt-6 text-sm">{t("trust.more")} <Link href="/legal/community-guidelines" className="font-semibold text-brand">{t("trust.guidelines")}</Link> · <Link href="/contact" className="font-semibold text-brand">{t("trust.contact")}</Link></p>
    </div>
  );
}
