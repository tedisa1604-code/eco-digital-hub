import { and, desc, eq, ilike, inArray, or, count, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { flat, qs, type SP } from "@/lib/params";
import { Pagination, StatusBadge, timeAgo } from "@/components/ui";
import { UserActions } from "@/components/admin/actions";
import { PhoneByCall } from "@/components/dash/verification-forms";
import { TrustBadges } from "@/components/trust-badges";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export default async function AdminUsers({ searchParams }: { searchParams: SP }) {
  const [me, t] = await Promise.all([pageUser("admin"), getT()]);
  const raw = await flat(searchParams); const page = Math.max(1, Number(raw.page) || 1);
  const u = schema.users; const where: SQL[] = [];
  if (raw.q) { const like = `%${raw.q.replace(/[%_]/g, "")}%`; where.push(or(ilike(u.email, like), ilike(u.fullName, like))!); }
  if (["client", "freelancer", "admin"].includes(raw.role)) where.push(eq(u.primaryRole, raw.role as "client"));
  if (["active", "suspended", "deactivated"].includes(raw.status)) where.push(eq(u.status, raw.status as "active"));
  const [rows, [{ total }]] = await Promise.all([
    db.select({ id: u.id, email: u.email, name: u.fullName, role: u.primaryRole, status: u.status, ev: u.emailVerifiedAt, phone: u.phone, pv: u.phoneVerifiedAt, idv: u.idVerifiedAt, country: u.country, at: u.createdAt,
      verifiedAt: schema.freelancerProfiles.verifiedAt, title: schema.freelancerProfiles.title })
      .from(u).leftJoin(schema.freelancerProfiles, eq(schema.freelancerProfiles.userId, u.id)).where(and(...where)).orderBy(desc(u.createdAt)).limit(25).offset((page - 1) * 25),
    db.select({ total: count() }).from(u).where(and(...where)),
  ]);
  const adminIds = new Set(rows.length ? (await db.select({ id: schema.userRoles.userId }).from(schema.userRoles)
    .where(and(eq(schema.userRoles.role, "admin"), inArray(schema.userRoles.userId, rows.map((r) => r.id))))).map((r) => r.id) : []);
  const modIds = new Set(rows.length ? (await db.select({ id: schema.userRoles.userId }).from(schema.userRoles)
    .where(and(eq(schema.userRoles.role, "moderator"), inArray(schema.userRoles.userId, rows.map((r) => r.id))))).map((r) => r.id) : []);
  return (<div className="space-y-4">
    <h1 className="text-2xl">{t("admin.usersTitle")}</h1>
    <form className="card grid gap-3 p-4 sm:grid-cols-[1fr_160px_160px_auto]" role="search">
      <label className="sr-only" htmlFor="uq">{t("admin.searchUsers")}</label><input id="uq" name="q" defaultValue={raw.q} placeholder={t("admin.nameOrEmail")} className="input" />
      <label className="sr-only" htmlFor="ur">{t("admin.role")}</label><select id="ur" name="role" defaultValue={raw.role ?? ""} className="input"><option value="">{t("admin.allRoles")}</option><option value="client">{t("admin.rolesClients")}</option><option value="freelancer">{t("admin.rolesFreelancers")}</option><option value="admin">{t("admin.rolesAdmins")}</option></select>
      <label className="sr-only" htmlFor="us">{t("admin.status")}</label><select id="us" name="status" defaultValue={raw.status ?? ""} className="input"><option value="">{t("admin.anyStatus")}</option>{["active", "suspended", "deactivated"].map((k) => <option key={k} value={k}>{t(`labels.userStatus.${k}`)}</option>)}</select>
      <button className="btn-primary">{t("common.filter")}</button>
    </form>
    <p className="text-sm">{t(total === 1 ? "admin.usersCount_one" : "admin.usersCount_other", { n: total })}</p>
    <div className="card overflow-x-auto"><table className="w-full min-w-[860px] text-start text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">{t("admin.user")}</th><th scope="col" className="p-3">{t("admin.role")}</th><th scope="col" className="p-3">{t("admin.status")}</th><th scope="col" className="p-3">{t("admin.email")}</th><th scope="col" className="p-3">{t("admin.joined")}</th><th scope="col" className="p-3">{t("admin.actions")}</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r) => (
        <tr key={r.id} className="align-top"><td className="p-3"><p className="font-semibold text-navy">{r.name}</p><p className="text-xs">{r.email}</p>{r.title && <p className="text-xs text-slate-500">{r.title}</p>}</td>
          <td className="p-3"><StatusBadge status={r.role} label={t(`labels.role.${r.role}`)} />{r.role !== "admin" && adminIds.has(r.id) && <span className="badge ms-1 bg-navy text-white">{t("labels.role.admin")}</span>}{modIds.has(r.id) && <span className="badge ms-1 bg-gold/30 text-navy">{t("labels.role.moderator")}</span>}{r.role === "freelancer" && r.verifiedAt && <span className="badge ms-1 bg-brand-light text-brand-dark">✓</span>}</td>
          <td className="p-3"><StatusBadge status={r.status} label={t(`labels.userStatus.${r.status}`)} /></td><td className="p-3">{r.ev ? t("admin.emailVerified") : t("admin.emailUnverified")}</td><td className="p-3">{timeAgo(r.at, t)}</td>
          <td className="p-3"><UserActions id={r.id} status={r.status} isFreelancer={r.role === "freelancer"} verified={!!r.verifiedAt} isSelf={r.id === me.id} emailVerified={!!r.ev} isAdmin={adminIds.has(r.id)} adminIsPrimary={r.role === "admin"} isModerator={modIds.has(r.id)} />
            {r.phone && <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs"><span className="text-slate-600" dir="ltr">{r.phone}</span><PhoneByCall userId={r.id} verified={!!r.pv} /></div>}
            <TrustBadges rep={{ jss: null, topRated: false, idVerified: !!r.idv, phoneVerified: !!r.pv }} t={t} className="mt-1.5" /></td></tr>))}</tbody>
    </table></div>
    <Pagination page={page} pages={Math.max(1, Math.ceil(total / 25))} href={(p) => "/admin/users" + qs(raw, { page: p })} t={t} />
  </div>);
}
