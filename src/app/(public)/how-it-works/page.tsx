import { getT } from "@/i18n/server";
export async function generateMetadata() { const t = await getT(); return { title: t("pages.howTitle"), description: t("seo.howDesc") }; }
export default async function Page() {
  const t = await getT();
  return (
    <div className="container-page max-w-3xl py-12">
      <h1 className="text-3xl">{t("pages.howTitle")}</h1>
      <div className="mt-6 space-y-4 leading-relaxed">
        <h2 className="text-xl">{t("pages.forClients")}</h2>
        <ol className="list-decimal space-y-2 ps-5">{[1, 2, 3, 4, 5].map((i) => <li key={i}>{t(`pages.c${i}`)}</li>)}</ol>
        <h2 className="text-xl">{t("pages.forFreelancers")}</h2>
        <ol className="list-decimal space-y-2 ps-5">{[1, 2, 3, 4].map((i) => <li key={i}>{t(`pages.f${i}`)}</li>)}</ol>
        <h2 className="text-xl">{t("pages.payments")}</h2>
        <p>{t("pages.paymentsBody")}</p>
      </div>
    </div>
  );
}
