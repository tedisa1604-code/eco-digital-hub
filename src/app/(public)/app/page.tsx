import type { Metadata } from "next";
import { headers } from "next/headers";
import { getT } from "@/i18n/server";
import { InstallButton } from "@/components/app/pwa";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("appPage.title"), description: t("appPage.lead") };
}

/** "Get the app" page: what the app gives you and how to install it on Android and iPhone. The visitor's own phone comes first. */
export default async function AppPage() {
  const t = await getT();
  const perks = ["perkIcon", "perkPush", "perkFast", "perkData"] as const;
  const isIphone = /iPhone|iPad|iPod/.test((await headers()).get("user-agent") ?? "");
  const android = (
    <section key="android">
      <h2 className="mt-10 text-xl">{t("appPage.stepsTitle")}</h2>
      <ol className="mt-3 list-decimal space-y-2 ps-6 text-sm">
        <li>{t("appPage.step1")}</li><li>{t("appPage.step2")}</li><li>{t("appPage.step3")}</li>
      </ol>
      <p className="mt-3 text-sm text-slate-500">{t("appPage.playSoon")}</p>
    </section>
  );
  const iphone = (
    <section key="iphone" id="iphone">
      <h2 className="mt-10 text-xl">{t("appPage.iosStepsTitle")}</h2>
      <ol className="mt-3 list-decimal space-y-2 ps-6 text-sm">
        <li>{t("appPage.iosStep1")}</li><li>{t("appPage.iosStep2")}</li><li>{t("appPage.iosStep3")}</li><li>{t("appPage.iosStep4")}</li>
      </ol>
      <p className="mt-3 text-sm text-slate-500">{t("appPage.iosNote")}</p>
    </section>
  );
  return (
    <div className="container-page py-14">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <p className="badge bg-brand-light text-brand-dark">{t("appPage.badge")}</p>
          <h1 className="mt-3 text-4xl font-bold">{t("appPage.title")}</h1>
          <p className="mt-4 max-w-2xl text-lg">{t("appPage.lead")}</p>
          <div className="mt-6"><InstallButton /></div>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {perks.map((k) => <li key={k} className="card flex gap-3 p-4 text-sm"><span aria-hidden className="text-brand">✓</span>{t(`appPage.${k}`)}</li>)}
          </ul>
          {isIphone ? [iphone, android] : [android, iphone]}
        </div>
        <div aria-hidden className="mx-auto hidden w-[300px] rounded-[2.5rem] border-[10px] border-navy bg-navy shadow-2xl lg:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/screen-home.png" alt="" className="w-full rounded-[1.8rem]" width={412} height={915} />
        </div>
      </div>
    </div>
  );
}
