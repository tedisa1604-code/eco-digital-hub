import Link from "next/link";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { ContactForm } from "@/components/contact-form";

export async function generateMetadata() { const t = await getT(); return { title: t("contactPage.title"), description: t("seo.contactDesc") }; }

export default async function Page() {
  const [t, user] = await Promise.all([getT(), getCurrentUser()]);
  return (
    <div className="container-page max-w-4xl py-12">
      <h1 className="text-3xl">{t("contactPage.title")}</h1>
      <p className="mt-3 max-w-2xl leading-relaxed">{t("contactPage.intro")}</p>
      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_280px]">
        <ContactForm name={user?.fullName ?? ""} email={user?.email ?? ""} />
        <aside className="space-y-4 text-sm">
          <div className="card p-5"><h2 className="text-base">{t("contactPage.emailTitle")}</h2>
            <dl className="mt-2 space-y-2">
              <div><dt className="text-slate-600">{t("contactPage.emailSupport")}</dt><dd><a href="mailto:support@ecodigitalhub.com" dir="ltr" className="font-semibold text-brand">support@ecodigitalhub.com</a></dd></div>
              <div><dt className="text-slate-600">{t("contactPage.emailInfo")}</dt><dd><a href="mailto:info@ecodigitalhub.com" dir="ltr" className="font-semibold text-brand">info@ecodigitalhub.com</a></dd></div>
            </dl></div>
          <div className="card p-5"><h2 className="text-base">{t("contactPage.membersTitle")}</h2><p className="mt-2">{t("contactPage.membersBody")}</p>
            <Link href={user ? "/dashboard/support" : "/login"} className="mt-3 inline-block font-semibold text-brand">{t("contactPage.membersLink")} <span aria-hidden className="inline-block rtl:rotate-180">→</span></Link></div>
          <div className="card p-5"><h2 className="text-base">{t("contactPage.responseTitle")}</h2><p className="mt-2">{t("contactPage.responseBody")}</p></div>
          <div className="card p-5"><h2 className="text-base">{t("contactPage.faqTitle")}</h2>
            <ul className="mt-2 space-y-1"><li><Link href="/how-it-works" className="text-brand underline underline-offset-2">{t("nav.howItWorks")}</Link></li><li><Link href="/pricing" className="text-brand underline underline-offset-2">{t("nav.pricing")}</Link></li></ul></div>
        </aside>
      </div>
    </div>
  );
}
