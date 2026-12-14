import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getT } from "@/i18n/server";

import { Empty, StatusBadge, timeAgo } from "@/components/ui";
import { DisputeActions } from "@/components/admin/actions";
export const dynamic = "force-dynamic";
export default async function AdminDisputes() {
  const [, t] = await Promise.all([pageUser("admin"), getT()]);
  const d = schema.disputes;
  const rows = await db.select({ d, title: schema.contracts.title, cid: schema.contracts.id, by: schema.users.email }).from(d)
    .innerJoin(schema.contracts, eq(schema.contracts.id, d.contractId)).innerJoin(schema.users, eq(schema.users.id, d.openedBy)).orderBy(desc(d.createdAt));
  return (<div className="max-w-4xl space-y-4"><h1 className="text-2xl">{t("admin.disputesTitle")}</h1>
    {rows.length ? <ul className="space-y-4">{rows.map(({ d: x, title, cid, by }) => (
      <li key={x.id} className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><Link href={`/dashboard/contracts/${cid}`} className="font-semibold text-navy">{title}</Link>
          <StatusBadge status={x.status === "open" ? "rejected" : x.status === "under_review" ? "interviewing" : "closed"} label={t(`labels.disputeStatus.${x.status}`)} /></div>
        <p className="text-xs text-slate-500">{t("admin.openedBy", { email: by, ago: timeAgo(x.createdAt, t) })}</p>
        <p className="whitespace-pre-line text-sm">{x.reason}</p>
        {x.resolution && <p className="rounded bg-canvas p-3 text-sm"><strong className="text-navy">{t("admin.resolution")}</strong> {x.resolution}</p>}
        <DisputeActions id={x.id} status={x.status} />
      </li>))}</ul> : <Empty title={t("admin.noDisputes")} />}
  </div>);
}
