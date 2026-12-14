import Link from "next/link";
import { pageUser } from "@/lib/session-guard";
import { myContracts } from "@/lib/contracts";
import { formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { formatDate, formatYear } from "@/i18n/dates";
import { Empty, StatusBadge, timeAgo } from "@/components/ui";
import type { SP } from "@/lib/params";

export const dynamic = "force-dynamic";
const TABS = [["active", "tabActive", ["pending_acceptance", "active", "submitted_for_review", "revision_requested", "disputed"]],
  ["completed", "tabCompleted", ["completed"]], ["cancelled", "tabCancelled", ["cancelled"]]] as const;

export default async function Contracts({ searchParams }: { searchParams: SP }) {
  const [user, t, locale] = await Promise.all([pageUser(), getT(), getLocale()]);
  const tab = (await searchParams).tab === "completed" ? "completed" : (await searchParams).tab === "cancelled" ? "cancelled" : "active";
  const all = await myContracts(user.id);
  const statuses = TABS.find((t) => t[0] === tab)![2] as readonly string[];
  const rows = all.filter((c) => statuses.includes(c.status));
  const isClient = user.primaryRole === "client";
  return (<div className="space-y-4">
    <h1 className="text-2xl">{isClient ? t("contracts.titleClient") : t("contracts.titleFreelancer")}</h1>
    <nav aria-label={t("contracts.filters")} className="flex flex-wrap gap-2">{TABS.map(([k, l, s]) => (
      <Link key={k} href={`/dashboard/contracts?tab=${k}`} aria-current={tab === k ? "page" : undefined}
        className={`badge min-h-[36px] px-4 no-underline ${tab === k ? "bg-brand text-white" : "bg-white text-navy ring-1 ring-slate-300"}`}>
        {t(`contracts.${l}`)} ({all.filter((c) => (s as readonly string[]).includes(c.status)).length})</Link>))}</nav>
    {rows.length ? <ul className="space-y-3">{rows.map((c) => (
      <li key={c.id} className="card flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><Link href={`/dashboard/contracts/${c.id}`} className="font-semibold text-navy">{c.title}</Link>
          <p className="text-sm">{c.clientId === user.id ? t("contracts.freelancerLabel", { name: c.freelancerName }) : t("contracts.clientLabel", { name: c.clientName })} · {t(`labels.paymentType.${c.paymentType}`)} · {formatMoney(c.amount, c.currency)}{c.paymentType === "hourly" && t("common.perHour")}</p>
          <p className="text-xs text-slate-500">{t("contracts.updated", { ago: timeAgo(c.updatedAt, t) })}{c.deadline && ` · ${t("contracts.due", { date: formatDate(c.deadline, locale) })}`}</p></div>
        <StatusBadge status={c.status === "pending_acceptance" ? "submitted" : c.status} label={t(`labels.contractStatus.${c.status}`)} />
      </li>))}</ul>
      : <Empty title={t(`contracts.empty${tab[0].toUpperCase()}${tab.slice(1)}`)}>{isClient ? <>{t("contracts.emptyClientBody")} <Link href="/dashboard/client/jobs" className="font-semibold text-brand">{t("contracts.yourJobs")}</Link>.</> : <>{t("contracts.emptyFreelancerBody")}</>}</Empty>}
  </div>);
}
