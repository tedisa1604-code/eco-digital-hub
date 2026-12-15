import { z } from "zod";
import { and, desc, eq, ilike, count, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";

export const GET = handler(async (req) => {
  await requireUser({ roles: ["admin", "moderator"] });
  const p = z.object({ q: z.string().trim().max(100).optional(), status: z.enum(["draft", "open", "paused", "closed", "in_progress", "completed", "cancelled"]).optional(),
    removed: z.enum(["1", "0"]).optional(), page: z.coerce.number().int().min(1).default(1) }).parse(Object.fromEntries(new URL(req.url).searchParams));
  const j = schema.jobs;
  const where: SQL[] = [];
  if (p.q) where.push(ilike(j.title, `%${p.q.replace(/[%_]/g, "")}%`));
  if (p.status) where.push(eq(j.status, p.status));
  if (p.removed) where.push(eq(j.removedByAdmin, p.removed === "1"));
  const [items, [{ total }]] = await Promise.all([
    db.select({ id: j.id, title: j.title, status: j.status, removedByAdmin: j.removedByAdmin, createdAt: j.createdAt,
      budgetMax: j.budgetMax, currency: j.currency, clientName: schema.users.fullName, clientEmail: schema.users.email })
      .from(j).innerJoin(schema.users, eq(schema.users.id, j.clientId)).where(and(...where))
      .orderBy(desc(j.createdAt)).limit(25).offset((p.page - 1) * 25),
    db.select({ total: count() }).from(j).where(and(...where)),
  ]);
  return ok({ items, total, page: p.page, pages: Math.max(1, Math.ceil(total / 25)) });
});
