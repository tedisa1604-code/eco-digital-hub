import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser } from "@/lib/api";

export const GET = handler(async () => {
  const user = await requireUser({ roles: ["freelancer"] });
  const p = schema.proposals;
  const items = await db.select({ id: p.id, status: p.status, bidAmount: p.bidAmount, currency: p.currency,
    deliveryDays: p.deliveryDays, createdAt: p.createdAt, jobId: schema.jobs.id, jobTitle: schema.jobs.title, jobStatus: schema.jobs.status })
    .from(p).innerJoin(schema.jobs, eq(schema.jobs.id, p.jobId)).where(eq(p.freelancerId, user.id)).orderBy(desc(p.createdAt));
  return ok({ items });
});
