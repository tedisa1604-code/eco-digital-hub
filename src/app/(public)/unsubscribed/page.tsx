import Link from "next/link";
import { getT } from "@/i18n/server";

export async function generateMetadata() { return { title: (await getT())("unsub.title"), robots: { index: false } }; }
export default async function Unsubscribed({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [t, sp] = await Promise.all([getT(), searchParams]);
  return (<div className="container-page max-w-xl py-16 text-center">
    <h1 className="text-2xl">{t(sp.error ? "unsub.errorTitle" : "unsub.title")}</h1>
    <p className="mt-3">{t(sp.error ? "unsub.errorBody" : "unsub.body")}</p>
    <Link href="/dashboard/notifications" className="btn-secondary mt-6 inline-flex no-underline">{t("unsub.manage")}</Link>
  </div>);
}
