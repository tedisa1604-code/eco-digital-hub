import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney } from "@/lib/validators";
import { getT } from "@/i18n/server";

import { StatusBadge, timeAgo } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function AdminContracts() {
  const [, t] = await Promise.all([pageUser("admin"), getT()]);
  const k = schema.contracts;
  const rows = await db.select({ c: k, client: schema.users.email, fl: sql<string>`(select email from users u where u.id = "contracts"."freelancer_id")` })
    .from(k).innerJoin(schema.users, eq(schema.users.id, k.clientId)).orderBy(desc(k.updatedAt)).limit(200);
  return (<div className="space-y-4"><h1 className="text-2xl">{t("admin.contractsTitle")}</h1>
    <div className="card overflow-x-auto"><table className="w-full min-w-[820px] text-start text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">{t("admin.contract")}</th><th scope="col" className="p-3">{t("admin.client")}</th><th scope="col" className="p-3">{t("admin.freelancer")}</th><th scope="col" className="p-3">{t("admin.amount")}</th><th scope="col" className="p-3">{t("admin.status")}</th><th scope="col" className="p-3">{t("admin.updated")}</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map(({ c, client, fl }) => (
        <tr key={c.id}><td className="p-3"><Link href={`/dashboard/contracts/${c.id}`} className="font-semibold text-navy">{c.title}</Link><p className="text-xs">{t(`labels.paymentType.${c.paymentType}`)}</p></td>
          <td className="p-3">{client}</td><td className="p-3">{fl}</td><td className="p-3">{formatMoney(c.amount, c.currency)}</td>
          <td className="p-3"><StatusBadge status={c.status} label={t(`labels.contractStatus.${c.status}`)} /></td><td className="p-3">{timeAgo(c.updatedAt, t)}</td></tr>))}</tbody></table></div></div>);
}
