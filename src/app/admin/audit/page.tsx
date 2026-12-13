import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
export const dynamic = "force-dynamic";
export default async function Audit() {
  await pageUser("admin");
  const a = schema.auditLogs;
  const rows = await db.select({ id: a.id, action: a.action, et: a.entityType, eid: a.entityId, ip: a.ip, at: a.createdAt, who: schema.users.email })
    .from(a).leftJoin(schema.users, eq(schema.users.id, a.actorId)).orderBy(desc(a.createdAt)).limit(300);
  return (<div className="space-y-4"><h1 className="text-2xl">Security and audit logs</h1><p className="text-sm">Latest 300 events.</p>
    <div className="card overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">When</th><th scope="col" className="p-3">Action</th><th scope="col" className="p-3">Actor</th><th scope="col" className="p-3">Target</th><th scope="col" className="p-3">IP</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r) => (
        <tr key={r.id}><td className="whitespace-nowrap p-3">{r.at.toISOString().replace("T", " ").slice(0, 19)}</td><td className="p-3"><code className="text-xs">{r.action}</code></td>
          <td className="p-3">{r.who ?? "—"}</td><td className="p-3 text-xs">{r.et} {r.eid?.slice(0, 8)}</td><td className="p-3 text-xs">{r.ip}</td></tr>))}</tbody></table></div></div>);
}
