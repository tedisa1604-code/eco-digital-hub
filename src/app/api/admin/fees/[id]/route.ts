import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const input = await body(req, z.object({ percent: z.number().min(0).max(50).optional(), isActive: z.boolean().optional() }));
  const [f] = await db.update(schema.platformFees).set({ ...(input.percent != null ? { percent: input.percent.toFixed(2) } : {}),
    ...(input.isActive != null ? { isActive: input.isActive } : {}) }).where(eq(schema.platformFees.id, Number((await params).id))).returning();
  if (!f) throw new HttpError(404, "Fee not found");
  await audit(admin.id, "admin.fee_updated", "platform_fee", String(f.id), input);
  return ok({ item: f });
});
