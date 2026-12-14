import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Alert } from "@/components/ui";
import { FeeEditor } from "@/components/admin/actions";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export default async function Fees() {
  const [, t] = await Promise.all([pageUser("admin"), getT()]);
  const fees = await db.select().from(schema.platformFees).orderBy(asc(schema.platformFees.id));
  return (<div className="max-w-3xl space-y-4">
    <h1 className="text-2xl">{t("admin.feesTitle")}</h1>
    <Alert kind="info">{t("admin.feesInfo")}</Alert>
    <ul className="card divide-y divide-slate-100">{fees.map((f) => (
      <li key={f.id} className="space-y-2 p-4"><p className="font-semibold text-navy">{f.name} <span className="text-sm font-normal">· {t("admin.chargedTo", { role: t(`labels.role.${f.appliesTo}`) })}{!f.isActive && ` · ${t("admin.disabled")}`}</span></p>
        <FeeEditor id={f.id} percent={f.percent} isActive={f.isActive} /></li>))}</ul>
  </div>);
}
