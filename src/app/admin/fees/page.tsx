import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Alert } from "@/components/ui";
import { FeeEditor } from "@/components/admin/actions";
export const dynamic = "force-dynamic";
export default async function Fees() {
  await pageUser("admin");
  const fees = await db.select().from(schema.platformFees).orderBy(asc(schema.platformFees.id));
  return (<div className="max-w-3xl space-y-4">
    <h1 className="text-2xl">Platform fees</h1>
    <Alert kind="info">Fees are stored here and will be applied to contract payments once a payment provider is connected. Changes are recorded in the audit log.</Alert>
    <ul className="card divide-y divide-slate-100">{fees.map((f) => (
      <li key={f.id} className="space-y-2 p-4"><p className="font-semibold text-navy">{f.name} <span className="text-sm font-normal">· charged to {f.appliesTo}s{!f.isActive && " · disabled"}</span></p>
        <FeeEditor id={f.id} percent={f.percent} isActive={f.isActive} /></li>))}</ul>
  </div>);
}
