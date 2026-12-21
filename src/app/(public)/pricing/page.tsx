import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getT } from "@/i18n/server";
import { Alert } from "@/components/ui";
import { chapaEnabled } from "@/lib/payments/chapa";

export async function generateMetadata() { const t = await getT(); return { title: t("pricingPage.title"), description: t("seo.pricingDesc") }; }
export const dynamic = "force-dynamic";

/** Fees come straight from the admin's Platform Fees settings, so this page never shows a number that isn't applied. */
export default async function Page() {
  const t = await getT();
  const fees = await db.select().from(schema.platformFees).where(eq(schema.platformFees.isActive, true));
  const pct = (role: "client" | "freelancer") => fees.filter((f) => f.appliesTo === role).reduce((s, f) => s + Number(f.percent), 0);
  const card = (role: "client" | "freelancer") => {
    const p = pct(role);
    return (
      <div className="card flex flex-col p-6">
        <h2 className="text-xl">{t(role === "client" ? "pricingPage.clientsTitle" : "pricingPage.freelancersTitle")}</h2>
        <p className="mt-4 text-4xl font-bold text-navy">{p > 0 ? `${p}%` : t("pricingPage.free")}</p>
        <p className="mt-1 text-sm text-slate-500">{p > 0 ? t(role === "client" ? "pricingPage.clientFeeHint" : "pricingPage.freelancerFeeHint") : t("pricingPage.noFee")}</p>
        <ul className="mt-5 flex-1 space-y-2 text-sm">
          {[1, 2, 3, 4].map((n) => <li key={n} className="flex gap-2"><span aria-hidden className="text-brand">✓</span>{t(`pricingPage.${role}${n}`)}</li>)}
        </ul>
        <Link href={`/register?role=${role}`} className="btn-primary mt-6 no-underline">{t(role === "client" ? "auth.joinClient" : "auth.applyFreelancer")}</Link>
      </div>
    );
  };
  return (
    <div className="container-page max-w-5xl py-12">
      <h1 className="text-3xl">{t("pricingPage.title")}</h1>
      <p className="mt-3 max-w-2xl leading-relaxed">{t("pricingPage.intro")}</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">{card("client")}{card("freelancer")}</div>
      <section className="mt-10 space-y-3">
        <h2 className="text-xl">{t("pricingPage.howTitle")}</h2>
        <p className="leading-relaxed">{t("pricingPage.howBody")}</p>
        <p className="leading-relaxed">{t("pricingPage.currencies")}</p>
        {!chapaEnabled() && <Alert kind="info">{t("pricingPage.notLive")} {t("trust.p1")}</Alert>}
        <p className="text-sm text-slate-500">{t("pricingPage.changes")} <Link href="/contact" className="text-brand underline">{t("pricingPage.questions")}</Link></p>
      </section>
    </div>
  );
}
