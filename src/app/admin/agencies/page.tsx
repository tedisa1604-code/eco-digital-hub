import Link from "next/link";
import { pageUser } from "@/lib/session-guard";
import { allAgencies } from "@/lib/agencies";
import { AgencyVerify } from "@/components/admin/actions";
import { Empty } from "@/components/ui";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";

export const dynamic = "force-dynamic";
/** Admin: every agency with its owner and team size; verify after checking registration and team. */
export default async function AdminAgencies() {
  const [, t, locale] = await Promise.all([pageUser("admin"), getT(), getLocale()]);
  const rows = await allAgencies();
  return (<div className="space-y-4">
    <h1 className="text-2xl">{t("agency.adminTitle")}</h1>
    <p className="max-w-3xl text-sm">{t("agency.adminIntro")}</p>
    {rows.length ? <div className="card overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
      <thead className="bg-canvas text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">{t("agency.name")}</th><th scope="col" className="p-3">{t("agency.owner")}</th>
        <th scope="col" className="p-3 text-right">{t("agency.teamSize")}</th><th scope="col" className="p-3">{t("agency.created")}</th><th scope="col" className="p-3">{t("agency.verified")}</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r) => (
        <tr key={r.agency.id}><td className="p-3"><Link href={`/agencies/${r.agency.id}`} className="font-semibold text-navy">{r.agency.name}</Link><span className="block text-xs text-slate-500">{[r.agency.city, r.agency.country].filter(Boolean).join(", ")}</span></td>
          <td className="p-3">{r.owner}<span className="block text-xs text-slate-500">{r.ownerEmail}</span></td><td className="p-3 text-right">{r.team}</td>
          <td className="p-3">{formatDate(r.agency.createdAt, locale)}</td><td className="p-3"><AgencyVerify id={r.agency.id} verified={!!r.agency.verifiedAt} /></td></tr>))}</tbody></table></div>
      : <Empty title={t("agency.adminNone")} />}
  </div>);
}
