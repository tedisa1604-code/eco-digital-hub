import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export default async function Audit() {
  const [, t] = await Promise.all([pageUser("admin"), getT()]);
  const a = schema.auditLogs;
  const rows = await db.select({ id: a.id, action: a.action, et: a.entityType, eid: a.entityId, ip: a.ip, at: a.createdAt, who: schema.users.email })
    .from(a).leftJoin(schema.users, eq(schema.users.id, a.actorId)).orderBy(desc(a.createdAt)).limit(300);
  return (<div className="space-y-4"><h1 className="text-2xl">{t("admin.auditTitle")}</h1><p className="text-sm">{t("admin.latest")}</p>
    <div className="card overflow-x-auto"><table className="w-full min-w-[760px] text-start text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">{t("admin.when")}</th><th scope="col" className="p-3">{t("admin.action")}</th><th scope="col" className="p-3">{t("admin.actor")}</th><th scope="col" className="p-3">{t("admin.target")}</th><th scope="col" className="p-3">{t("admin.ip")}</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r) => (
        <tr key={r.id}><td className="whitespace-nowrap p-3">{r.at.toISOString().replace("T", " ").slice(0, 19)}</td><td className="p-3"><code className="text-xs">{r.action}</code></td>
          <td className="p-3">{r.who ?? "—"}</td><td className="p-3 text-xs">{r.et} {r.eid?.slice(0, 8)}</td><td className="p-3 text-xs">{r.ip}</td></tr>))}</tbody></table></div></div>);
}
