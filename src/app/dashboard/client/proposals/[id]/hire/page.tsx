import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney } from "@/lib/validators";
import { Alert, Avatar } from "@/components/ui";
import { HireForm } from "@/components/dash/contract-actions";

export default async function Hire({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageUser("client");
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db.select({ p: schema.proposals, job: schema.jobs, fl: { id: schema.users.id, name: schema.users.fullName, avatar: schema.users.avatarUrl } })
    .from(schema.proposals).innerJoin(schema.jobs, eq(schema.jobs.id, schema.proposals.jobId)).innerJoin(schema.users, eq(schema.users.id, schema.proposals.freelancerId))
    .where(eq(schema.proposals.id, id));
  if (!row || row.job.clientId !== user.id) notFound();
  const blocked = ["withdrawn", "rejected", "accepted"].includes(row.p.status) ? `This proposal is ${row.p.status}.` : !["open", "paused"].includes(row.job.status) ? "This job is no longer hiring." : null;
  return (
    <div className="max-w-3xl space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm"><Link href={`/dashboard/client/jobs/${row.job.id}`} className="text-brand">{row.job.title}</Link> / Hire</nav>
      <h1 className="text-2xl">Hire {row.fl.name}</h1>
      <div className="card flex items-center gap-3 p-4"><Avatar name={row.fl.name} url={row.fl.avatar} />
        <p className="text-sm">Proposed <strong className="text-navy">{formatMoney(row.p.bidAmount, row.p.currency)}</strong> · {row.p.deliveryDays} days</p></div>
      {blocked ? <Alert kind="warning">{blocked}</Alert> : <HireForm proposalId={row.p.id} currency={row.p.currency} defaultAmount={row.p.bidAmount} defaultTitle={row.job.title} jobType={row.job.projectType} />}
    </div>
  );
}
