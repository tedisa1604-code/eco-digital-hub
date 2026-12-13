import { and, desc, eq, ilike, or, count, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { flat, qs, type SP } from "@/lib/params";
import { Pagination, StatusBadge, timeAgo } from "@/components/ui";
import { UserActions } from "@/components/admin/actions";
export const dynamic = "force-dynamic";
export default async function AdminUsers({ searchParams }: { searchParams: SP }) {
  const me = await pageUser("admin");
  const raw = await flat(searchParams); const page = Math.max(1, Number(raw.page) || 1);
  const u = schema.users; const where: SQL[] = [];
  if (raw.q) { const like = `%${raw.q.replace(/[%_]/g, "")}%`; where.push(or(ilike(u.email, like), ilike(u.fullName, like))!); }
  if (["client", "freelancer", "admin"].includes(raw.role)) where.push(eq(u.primaryRole, raw.role as "client"));
  if (["active", "suspended", "deactivated"].includes(raw.status)) where.push(eq(u.status, raw.status as "active"));
  const [rows, [{ total }]] = await Promise.all([
    db.select({ id: u.id, email: u.email, name: u.fullName, role: u.primaryRole, status: u.status, ev: u.emailVerifiedAt, country: u.country, at: u.createdAt,
      verifiedAt: schema.freelancerProfiles.verifiedAt, title: schema.freelancerProfiles.title })
      .from(u).leftJoin(schema.freelancerProfiles, eq(schema.freelancerProfiles.userId, u.id)).where(and(...where)).orderBy(desc(u.createdAt)).limit(25).offset((page - 1) * 25),
    db.select({ total: count() }).from(u).where(and(...where)),
  ]);
  return (<div className="space-y-4">
    <h1 className="text-2xl">User management</h1>
    <form className="card grid gap-3 p-4 sm:grid-cols-[1fr_160px_160px_auto]" role="search">
      <label className="sr-only" htmlFor="uq">Search users</label><input id="uq" name="q" defaultValue={raw.q} placeholder="Name or email" className="input" />
      <label className="sr-only" htmlFor="ur">Role</label><select id="ur" name="role" defaultValue={raw.role ?? ""} className="input"><option value="">All roles</option><option value="client">Clients</option><option value="freelancer">Freelancers</option><option value="admin">Admins</option></select>
      <label className="sr-only" htmlFor="us">Status</label><select id="us" name="status" defaultValue={raw.status ?? ""} className="input"><option value="">Any status</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option></select>
      <button className="btn-primary">Filter</button>
    </form>
    <p className="text-sm">{total} users</p>
    <div className="card overflow-x-auto"><table className="w-full min-w-[860px] text-left text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">User</th><th scope="col" className="p-3">Role</th><th scope="col" className="p-3">Status</th><th scope="col" className="p-3">Email</th><th scope="col" className="p-3">Joined</th><th scope="col" className="p-3">Actions</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r) => (
        <tr key={r.id} className="align-top"><td className="p-3"><p className="font-semibold text-navy">{r.name}</p><p className="text-xs">{r.email}</p>{r.title && <p className="text-xs text-slate-500">{r.title}</p>}</td>
          <td className="p-3"><StatusBadge status={r.role} />{r.role === "freelancer" && r.verifiedAt && <span className="badge ml-1 bg-brand-light text-brand-dark">✓</span>}</td>
          <td className="p-3"><StatusBadge status={r.status} /></td><td className="p-3">{r.ev ? "Verified" : "Unverified"}</td><td className="p-3">{timeAgo(r.at)}</td>
          <td className="p-3"><UserActions id={r.id} status={r.status} isFreelancer={r.role === "freelancer"} verified={!!r.verifiedAt} isSelf={r.id === me.id} emailVerified={!!r.ev} /></td></tr>))}</tbody>
    </table></div>
    <Pagination page={page} pages={Math.max(1, Math.ceil(total / 25))} href={(p) => "/admin/users" + qs(raw, { page: p })} />
  </div>);
}
