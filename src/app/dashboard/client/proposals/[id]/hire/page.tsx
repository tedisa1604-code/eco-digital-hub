import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney } from "@/lib/validators";
import { Alert, Avatar } from "@/components/ui";
import { HireForm } from "@/components/dash/contract-actions";
import { getT } from "@/i18n/server";

export default async function Hire({ params }: { params: Promise<{ id: string }> }) {
  const [user, t] = await Promise.all([pageUser("client"), getT()]);
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db.select({ p: schema.proposals, job: schema.jobs, fl: { id: schema.users.id, name: schema.users.fullName, avatar: schema.users.avatarUrl } })
    .from(schema.proposals).innerJoin(schema.jobs, eq(schema.jobs.id, schema.proposals.jobId)).innerJoin(schema.users, eq(schema.users.id, schema.proposals.freelancerId))
    .where(eq(schema.proposals.id, id));
  if (!row || row.job.clientId !== user.id) notFound();
  const blocked = ["withdrawn", "rejected", "accepted"].includes(row.p.status) ? t(`errors.proposalIs_${row.p.status}`) : !["open", "paused"].includes(row.job.status) ? t("errors.This job is no longer hiring") : null;
  return (
    <div className="max-w-3xl space-y-6">
      <nav aria-label={t("common.breadcrumb")} className="text-sm"><Link href={`/dashboard/client/jobs/${row.job.id}`} className="text-brand underline underline-offset-2">{row.job.title}</Link> / {t("contracts.breadcrumbHire")}</nav>
      <h1 className="text-2xl">{t("hire.title", { name: row.fl.name })}</h1>
      <div className="card flex items-center gap-3 p-4"><Avatar name={row.fl.name} url={row.fl.avatar} />
        <p className="text-sm">{t("hire.proposed", { amount: formatMoney(row.p.bidAmount, row.p.currency), days: row.p.deliveryDays })}</p></div>
      {blocked ? <Alert kind="warning">{blocked}</Alert> : <HireForm proposalId={row.p.id} currency={row.p.currency} defaultAmount={row.p.bidAmount} defaultTitle={row.job.title} jobType={row.job.projectType} />}
    </div>
  );
}
