import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Admin features an open job for 1–30 days (shown first on the home page and job search), or stops featuring it. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const { days } = await body(req, z.object({ days: z.coerce.number().int().min(0).max(30) }));
  const id = (await params).id;
  const until = days ? new Date(Date.now() + days * 86400_000) : null;
  const [j] = await db.update(schema.jobs).set({ featuredUntil: until })
    .where(and(eq(schema.jobs.id, id), days ? and(eq(schema.jobs.status, "open"), eq(schema.jobs.removedByAdmin, false)) : undefined)).returning({ id: schema.jobs.id });
  if (!j) throw new HttpError(409, "Only open, visible jobs can be featured");
  await audit(admin.id, days ? "admin.job_featured" : "admin.job_unfeatured", "job", id, { days });
  return ok({ featuredUntil: until });
});
