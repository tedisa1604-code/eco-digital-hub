import { getT } from "@/i18n/server";
export async function generateMetadata() { return { title: (await getT())("pages.privacyTitle") }; }
export default async function Page() {
  const t = await getT();
  return (<div className="container-page max-w-3xl py-12"><h1 className="text-3xl">{t("pages.privacyTitle")}</h1>
    <div className="mt-6 space-y-4 leading-relaxed"><p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">{t("pages.privacyDraft")}</p><p>{t("pages.privacySummary")}</p></div></div>);
}
