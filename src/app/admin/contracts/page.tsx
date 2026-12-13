import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { CONTRACT_LABELS, formatMoney } from "@/lib/validators";
import { StatusBadge, timeAgo } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function AdminContracts() {
  await pageUser("admin");
  const k = schema.contracts;
  const rows = await db.select({ c: k, client: schema.users.email, fl: sql<string>`(select email from users u where u.id = "contracts"."freelancer_id")` })
    .from(k).innerJoin(schema.users, eq(schema.users.id, k.clientId)).orderBy(desc(k.updatedAt)).limit(200);
  return (<div className="space-y-4"><h1 className="text-2xl">Contracts</h1>
    <div className="card overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">Contract</th><th scope="col" className="p-3">Client</th><th scope="col" className="p-3">Freelancer</th><th scope="col" className="p-3">Amount</th><th scope="col" className="p-3">Status</th><th scope="col" className="p-3">Updated</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map(({ c, client, fl }) => (
        <tr key={c.id}><td className="p-3"><Link href={`/dashboard/contracts/${c.id}`} className="font-semibold text-navy">{c.title}</Link><p className="text-xs">{CONTRACT_LABELS.paymentType[c.paymentType]}</p></td>
          <td className="p-3">{client}</td><td className="p-3">{fl}</td><td className="p-3">{formatMoney(c.amount, c.currency)}</td>
          <td className="p-3"><StatusBadge status={c.status} label={CONTRACT_LABELS.status[c.status]} /></td><td className="p-3">{timeAgo(c.updatedAt)}</td></tr>))}</tbody></table></div></div>);
}
