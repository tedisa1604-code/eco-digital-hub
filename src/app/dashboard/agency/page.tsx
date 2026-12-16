import Link from "next/link";
import { pageUser } from "@/lib/session-guard";
import { myAgency, myInvitations, members, teamPerformance, agencyContracts, agencyEarnings, canManage } from "@/lib/agencies";
import { AgencyForm, InviteMember, MemberActions, InvitationAnswer, LeaveOrClose, AssignWork } from "@/components/dash/agency";
import { Avatar, StatusBadge } from "@/components/ui";
import { formatMoney } from "@/lib/validators";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";

export const dynamic = "force-dynamic";
export async function generateMetadata() { return { title: (await getT())("agency.title"), robots: { index: false } }; }

/** Agency home: invitations, or create an agency, or (as a member) the team, its contracts, assignments, earnings and performance. */
export default async function AgencyPage() {
  const [user, t, locale] = await Promise.all([pageUser("freelancer"), getT(), getLocale()]);
  const [mine, invites] = await Promise.all([myAgency(user.id), myInvitations(user.id)]);
  const Invitations = () => invites.length ? (
    <section className="card space-y-3 p-5" aria-labelledby="inv-h"><h2 id="inv-h" className="text-lg">{t("agency.invitations")}</h2>
      {invites.map((i) => <div key={i.agency.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-canvas p-3">
        <p><Link href={`/agencies/${i.agency.id}`} className="font-semibold text-navy">{i.agency.name}</Link> <span className="text-sm text-slate-500">· {t(`agency.r_${i.role}`)}</span></p>
        <InvitationAnswer agencyId={i.agency.id} /></div>)}
    </section>) : null;

  if (!mine) return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl">{t("agency.title")}</h1>
      <Invitations />
      <section className="card p-6" aria-labelledby="new-h"><h2 id="new-h" className="text-lg">{t("agency.startTitle")}</h2>
        <p className="mb-4 mt-1 text-sm">{t("agency.startBody")}</p>
        {user.emailVerified ? <AgencyForm /> : <p className="text-sm">{t("agency.verifyFirst")}</p>}</section>
    </div>);

  const ag = mine.agency, manage = canManage(mine.role), isOwner = mine.role === "owner";
  const [team, perf, contracts, earnings] = await Promise.all([members(ag.id, manage ? ["active", "invited"] : ["active"]), teamPerformance(ag.id), agencyContracts(ag.id), agencyEarnings(ag.id)]);
  const active = team.filter((m) => m.status === "active");
  const nameOf = new Map(active.map((m) => [m.userId, m.name]));
  const visible = manage ? contracts : contracts.filter((c) => c.assignedTo === user.id);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl">{ag.name} {ag.verifiedAt && <span className="badge ml-1 bg-brand-light align-middle text-brand-dark">✔ {t("agency.verified")}</span>}</h1>
          <p className="text-sm text-slate-500">{t(`agency.r_${mine.role}`)} · <Link href={`/agencies/${ag.id}`} className="font-semibold text-brand">{t("agency.viewPublic")}</Link></p></div>
      </div>
      <Invitations />
      {manage && <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5"><p className="text-sm text-slate-500">{t("agency.teamSize")}</p><p className="text-2xl font-bold text-navy">{active.length}</p></div>
        <div className="card p-5"><p className="text-sm text-slate-500">{t("agency.openContracts")}</p><p className="text-2xl font-bold text-navy">{contracts.filter((c) => !["completed", "cancelled"].includes(c.status)).length}</p></div>
        <div className="card p-5"><p className="text-sm text-slate-500">{t("agency.earnings")}</p><p className="text-2xl font-bold text-brand">{earnings.length ? earnings.map((e) => formatMoney(e.net, e.currency)).join(" · ") : formatMoney(0, "ETB")}</p>
          <p className="text-xs text-slate-500">{t("agency.earningsHint")}</p></div>
      </div>}

      <section className="card p-5" aria-labelledby="team-h"><h2 id="team-h" className="mb-3 text-lg">{t("agency.team")}</h2>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs uppercase text-slate-500"><tr><th scope="col" className="p-2">{t("agency.member")}</th><th scope="col" className="p-2">{t("agency.role")}</th>
            <th scope="col" className="p-2 text-right">{t("agency.assigned")}</th><th scope="col" className="p-2 text-right">{t("agency.completed")}</th><th scope="col" className="p-2 text-right">{t("agency.rating")}</th>{manage && <th scope="col" className="p-2"><span className="sr-only">{t("agency.actions")}</span></th>}</tr></thead>
          <tbody className="divide-y divide-slate-100">{team.map((m) => { const p = perf.get(m.userId); return (
            <tr key={m.userId}><td className="p-2"><span className="flex items-center gap-2"><Avatar name={m.name} url={m.avatarUrl} size={32} />
              <span><Link href={`/freelancers/${m.userId}`} className="font-semibold text-navy">{m.name}</Link><span className="block text-xs text-slate-500">{m.headline || m.title}</span></span></span></td>
              <td className="p-2">{m.status === "invited" ? <StatusBadge status="submitted" label={t("agency.invited")} /> : t(`agency.r_${m.role}`)}</td>
              <td className="p-2 text-right">{p?.assigned ?? 0}</td><td className="p-2 text-right">{p?.completed ?? 0}</td><td className="p-2 text-right">{p?.rating ? `★ ${p.rating}` : "—"}</td>
              {manage && <td className="p-2">{m.role !== "owner" && m.userId !== user.id && (isOwner || m.role === "member") && <MemberActions userId={m.userId} role={m.role} status={m.status} isOwner={isOwner} />}</td>}</tr>); })}</tbody></table></div>
        {manage && <div className="mt-5 border-t border-slate-200 pt-4"><InviteMember isOwner={isOwner} /></div>}
      </section>

      <section className="card p-5" aria-labelledby="work-h"><h2 id="work-h" className="mb-3 text-lg">{t(manage ? "agency.contracts" : "agency.myAssignments")}</h2>
        {visible.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs uppercase text-slate-500"><tr><th scope="col" className="p-2">{t("agency.contract")}</th><th scope="col" className="p-2">{t("agency.client")}</th>
            <th scope="col" className="p-2">{t("agency.deadline")}</th><th scope="col" className="p-2">{t("agency.assignedTo")}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{visible.map((c) => (
            <tr key={c.id}><td className="p-2">{isOwner ? <Link href={`/dashboard/contracts/${c.id}`} className="font-semibold text-navy">{c.title}</Link> : <span className="font-semibold text-navy">{c.title}</span>}
              <span className="block text-xs text-slate-500">{formatMoney(c.amount, c.currency)} · {t(`labels.contractStatus.${c.status}`)}</span></td>
              <td className="p-2">{c.client}</td><td className="p-2">{c.deadline ? formatDate(c.deadline, locale) : "—"}</td>
              <td className="p-2">{manage && !["completed", "cancelled"].includes(c.status) ? <AssignWork contractId={c.id} assignedTo={c.assignedTo} members={active.map((m) => ({ userId: m.userId, name: m.name }))} />
                : (c.assignedTo ? nameOf.get(c.assignedTo) ?? "—" : t("agency.unassigned"))}</td></tr>))}</tbody></table></div>
          : <p className="text-sm">{t(manage ? "agency.noContracts" : "agency.noAssignments")}</p>}
        {!isOwner && <p className="mt-3 text-xs text-slate-500">{t("agency.memberNote")}</p>}
      </section>

      {manage && <section className="card p-5" aria-labelledby="prof-h"><h2 id="prof-h" className="mb-3 text-lg">{t("agency.profile")}</h2>
        <AgencyForm editing initial={ag} /></section>}
      <section className="card p-5"><LeaveOrClose owner={isOwner} /></section>
    </div>
  );
}
