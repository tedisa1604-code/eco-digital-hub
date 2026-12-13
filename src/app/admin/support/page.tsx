import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { CONTRACT_LABELS } from "@/lib/validators";
import { Empty, StatusBadge, timeAgo } from "@/components/ui";
import { TicketReply } from "@/components/admin/actions";
export const dynamic = "force-dynamic";
export default async function AdminSupport() {
  await pageUser("admin");
  const t = schema.supportTickets;
  const rows = await db.select({ t, email: schema.users.email, name: schema.users.fullName }).from(t).innerJoin(schema.users, eq(schema.users.id, t.userId)).orderBy(desc(t.createdAt)).limit(200);
  return (<div className="max-w-4xl space-y-4"><h1 className="text-2xl">Support requests</h1>
    {rows.length ? <ul className="space-y-3">{rows.map(({ t: x, email, name }) => (
      <li key={x.id} className="card space-y-2 p-5 text-sm">
        <p className="flex flex-wrap justify-between gap-2"><span className="font-semibold text-navy">{x.subject}</span><StatusBadge status={x.status === "resolved" ? "accepted" : x.status === "open" ? "submitted" : x.status} label={CONTRACT_LABELS.ticket[x.status]} /></p>
        <p className="text-xs text-slate-500">{name} · {email} · {timeAgo(x.createdAt)}</p>
        <p className="whitespace-pre-line">{x.body}</p>
        {x.adminReply && <p className="rounded bg-brand-light p-2"><strong>Reply sent:</strong> {x.adminReply}</p>}
        <TicketReply id={x.id} status={x.status} />
      </li>))}</ul> : <Empty title="No support requests" />}
  </div>);
}
