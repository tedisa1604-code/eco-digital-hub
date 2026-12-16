import { asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";

/** ID checks waiting for a decision, oldest first, plus the latest decisions. Administrators only (not moderators). */
export const GET = handler(async () => {
  await requireUser({ roles: ["admin"] });
  const v = schema.idVerifications, u = schema.users;
  const cols = { id: v.id, status: v.status, docType: v.docType, nameOnDoc: v.nameOnDoc, hasBack: v.backKey, createdAt: v.createdAt,
    reviewedAt: v.reviewedAt, rejectReason: v.rejectReason, user: { id: u.id, fullName: u.fullName, email: u.email, country: u.country } };
  const [pending, recent] = await Promise.all([
    db.select(cols).from(v).innerJoin(u, eq(u.id, v.userId)).where(eq(v.status, "pending")).orderBy(asc(v.createdAt)),
    db.select(cols).from(v).innerJoin(u, eq(u.id, v.userId)).where(inArray(v.status, ["approved", "rejected"])).orderBy(desc(v.reviewedAt)).limit(30),
  ]);
  return ok({ pending: pending.map((p) => ({ ...p, hasBack: !!p.hasBack })), recent });
});
