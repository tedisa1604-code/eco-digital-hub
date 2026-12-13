import Link from "next/link";
import { pageUser } from "@/lib/session-guard";
import { myContracts } from "@/lib/contracts";
import { CONTRACT_LABELS, formatMoney } from "@/lib/validators";
import { Empty, StatusBadge, timeAgo } from "@/components/ui";
import type { SP } from "@/lib/params";

export const dynamic = "force-dynamic";
const TABS = [["active", "Active", ["pending_acceptance", "active", "submitted_for_review", "revision_requested", "disputed"]],
  ["completed", "Completed", ["completed"]], ["cancelled", "Cancelled", ["cancelled"]]] as const;

export default async function Contracts({ searchParams }: { searchParams: SP }) {
  const user = await pageUser();
  const tab = (await searchParams).tab === "completed" ? "completed" : (await searchParams).tab === "cancelled" ? "cancelled" : "active";
  const all = await myContracts(user.id);
  const statuses = TABS.find((t) => t[0] === tab)![2] as readonly string[];
  const rows = all.filter((c) => statuses.includes(c.status));
  const isClient = user.primaryRole === "client";
  return (<div className="space-y-4">
    <h1 className="text-2xl">{isClient ? "Contracts" : "Contracts and projects"}</h1>
    <nav aria-label="Contract filters" className="flex gap-2">{TABS.map(([k, l, s]) => (
      <Link key={k} href={`/dashboard/contracts?tab=${k}`} aria-current={tab === k ? "page" : undefined}
        className={`badge min-h-[36px] px-4 no-underline ${tab === k ? "bg-brand text-white" : "bg-white text-navy ring-1 ring-slate-300"}`}>
        {l} ({all.filter((c) => (s as readonly string[]).includes(c.status)).length})</Link>))}</nav>
    {rows.length ? <ul className="space-y-3">{rows.map((c) => (
      <li key={c.id} className="card flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><Link href={`/dashboard/contracts/${c.id}`} className="font-semibold text-navy">{c.title}</Link>
          <p className="text-sm">{c.clientId === user.id ? `Freelancer: ${c.freelancerName}` : `Client: ${c.clientName}`} · {CONTRACT_LABELS.paymentType[c.paymentType]} · {formatMoney(c.amount, c.currency)}{c.paymentType === "hourly" && "/hr"}</p>
          <p className="text-xs text-slate-500">Updated {timeAgo(c.updatedAt)}{c.deadline && ` · Due ${c.deadline}`}</p></div>
        <StatusBadge status={c.status === "pending_acceptance" ? "submitted" : c.status} label={CONTRACT_LABELS.status[c.status]} />
      </li>))}</ul>
      : <Empty title={tab === "active" ? "No active contracts" : `No ${tab} contracts`}>{isClient ? <>Hire from a proposal on <Link href="/dashboard/client/jobs" className="font-semibold text-brand">your jobs</Link>.</> : <>Contracts appear here when a client hires you.</>}</Empty>}
  </div>);
}
