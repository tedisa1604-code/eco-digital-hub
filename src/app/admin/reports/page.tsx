import { pageUser } from "@/lib/session-guard";
import { getT } from "@/i18n/server";

export default async function Reports() {
  const [, t] = await Promise.all([pageUser("admin"), getT()]);
  const R = ["users", "jobs", "proposals", "contracts", "payments", "payouts", "disputes"].map((k) => { const K = k[0].toUpperCase() + k.slice(1); return [k, t(`admin.report${K}`), t(`admin.report${K}Body`)]; });
  return (<div className="max-w-3xl space-y-4">
    <h1 className="text-2xl">{t("admin.reportsTitle")}</h1>
    <p className="text-sm">{t("admin.reportsIntro")}</p>
    <ul className="grid gap-4 sm:grid-cols-2">{R.map(([k, ttl, d]) => (
      <li key={k} className="card space-y-3 p-5"><h2 className="text-base">{ttl}</h2><p className="text-sm">{d}</p>
        <div className="flex flex-wrap gap-2"><a href={`/api/admin/export/${k}?format=xlsx`} className="btn-primary no-underline">{t("admin.downloadExcel")}</a>
          <a href={`/api/admin/export/${k}`} className="btn-secondary no-underline">{t("admin.downloadCsv")}</a></div></li>))}</ul>
  </div>);
}
