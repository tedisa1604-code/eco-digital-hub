import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { CONTRACT_LABELS } from "@/lib/validators";
import { Empty, StatusBadge, timeAgo } from "@/components/ui";
import { DisputeActions } from "@/components/admin/actions";
export const dynamic = "force-dynamic";
export default async function AdminDisputes() {
  await pageUser("admin");
  const d = schema.disputes;
  const rows = await db.select({ d, title: schema.contracts.title, cid: schema.contracts.id, by: schema.users.email }).from(d)
    .innerJoin(schema.contracts, eq(schema.contracts.id, d.contractId)).innerJoin(schema.users, eq(schema.users.id, d.openedBy)).orderBy(desc(d.createdAt));
  return (<div className="max-w-4xl space-y-4"><h1 className="text-2xl">Disputes</h1>
    {rows.length ? <ul className="space-y-4">{rows.map(({ d: x, title, cid, by }) => (
      <li key={x.id} className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><Link href={`/dashboard/contracts/${cid}`} className="font-semibold text-navy">{title}</Link>
          <StatusBadge status={x.status === "open" ? "rejected" : x.status === "under_review" ? "interviewing" : "closed"} label={CONTRACT_LABELS.dispute[x.status]} /></div>
        <p className="text-xs text-slate-500">Opened by {by} · {timeAgo(x.createdAt)}</p>
        <p className="whitespace-pre-line text-sm">{x.reason}</p>
        {x.resolution && <p className="rounded bg-canvas p-3 text-sm"><strong className="text-navy">Resolution:</strong> {x.resolution}</p>}
        <DisputeActions id={x.id} status={x.status} />
      </li>))}</ul> : <Empty title="No disputes" />}
  </div>);
}
