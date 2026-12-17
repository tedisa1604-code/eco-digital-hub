import { getT } from "@/i18n/server";
export async function generateMetadata() { const t = await getT(); return { title: t("pages.aboutTitle"), description: t("seo.aboutDesc") }; }
export default async function Page() {
  const t = await getT();
  return (<div className="container-page max-w-3xl py-12"><h1 className="text-3xl">{t("pages.aboutTitle")}</h1>
    <div className="mt-6 space-y-4 leading-relaxed"><p>{t("pages.about1")}</p><p>{t("pages.about2")}</p></div></div>);
}
