import Link from "next/link";
import { getT } from "@/i18n/server";
export async function generateMetadata() {
  return { title: (await getT())("common.notFoundTitle"), robots: { index: false } };
}
export default async function NotFound() {
  const t = await getT();
  return (<main id="main" className="container-page flex min-h-[60vh] flex-col items-center justify-center text-center">
    <h1 className="text-3xl">{t("common.notFoundTitle")}</h1><p className="mt-2">{t("common.notFoundBody")}</p>
    <Link href="/" className="btn-primary mt-6 no-underline">{t("common.backHome")}</Link></main>);
}
