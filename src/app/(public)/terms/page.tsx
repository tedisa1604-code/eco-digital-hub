import { getT } from "@/i18n/server";
export async function generateMetadata() { return { title: (await getT())("pages.termsTitle") }; }
export default async function Page() {
  const t = await getT();
  return (<div className="container-page max-w-3xl py-12"><h1 className="text-3xl">{t("pages.termsTitle")}</h1>
    <div className="mt-6"><p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">{t("pages.termsDraft")}</p></div></div>);
}
