import { z } from "zod";
import { and, desc, eq, ilike, or, count, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";

const q = z.object({ q: z.string().trim().max(100).optional(), role: z.enum(["client", "freelancer", "admin"]).optional(),
  status: z.enum(["active", "suspended", "deactivated"]).optional(), page: z.coerce.number().int().min(1).default(1) });

export const GET = handler(async (req) => {
  await requireUser({ roles: ["admin"] });
  const p = q.parse(Object.fromEntries(new URL(req.url).searchParams));
  const u = schema.users;
  const where: SQL[] = [];
  if (p.q) { const like = `%${p.q.replace(/[%_]/g, "")}%`; where.push(or(ilike(u.email, like), ilike(u.fullName, like))!); }
  if (p.role) where.push(eq(u.primaryRole, p.role));
  if (p.status) where.push(eq(u.status, p.status));
  const [items, [{ total }]] = await Promise.all([
    db.select({ id: u.id, email: u.email, fullName: u.fullName, primaryRole: u.primaryRole, status: u.status,
      emailVerifiedAt: u.emailVerifiedAt, country: u.country, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt,
      verifiedAt: schema.freelancerProfiles.verifiedAt })
      .from(u).leftJoin(schema.freelancerProfiles, eq(schema.freelancerProfiles.userId, u.id))
      .where(and(...where)).orderBy(desc(u.createdAt)).limit(25).offset((p.page - 1) * 25),
    db.select({ total: count() }).from(u).where(and(...where)),
  ]);
  return ok({ items, total, page: p.page, pages: Math.max(1, Math.ceil(total / 25)) });
});
