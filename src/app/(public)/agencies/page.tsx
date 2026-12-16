import Link from "next/link";
import { listPublicAgencies } from "@/lib/agencies";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("agency.directoryTitle"), description: t("agency.directoryMeta"), alternates: { canonical: "/agencies" } };
}

export default async function AgenciesPage() {
  const t = await getT();
  const list = await listPublicAgencies();
  return (
    <div className="container-page max-w-5xl py-12">
      <h1 className="text-4xl font-bold">{t("agency.directoryTitle")}</h1>
      <p className="mt-2 max-w-2xl text-lg">{t("agency.directoryIntro")}</p>
      {list.length === 0 ? (
        <div className="card mt-8 p-8 text-center">
          <p>{t("agency.directoryEmpty")}</p>
          <Link href="/dashboard/agency" className="btn-primary mt-4 inline-block no-underline">{t("agency.start")}</Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {list.map((ag) => (
            <li key={ag.id} className="card flex flex-col p-5">
              <h2 className="text-xl font-semibold"><Link href={`/agencies/${ag.id}`} className="text-navy">{ag.name}</Link></h2>
              {ag.tagline && <p className="mt-1">{ag.tagline}</p>}
              <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-600">
                {ag.verifiedAt ? <span className="font-semibold text-brand">✔ {t("agency.verified")}</span> : <span>{t("agency.notVerified")}</span>}
                {(ag.city || ag.country) && <span>{[ag.city, ag.country].filter(Boolean).join(", ")}</span>}
                <span>{t("agency.teamCount", { n: ag.team })}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
