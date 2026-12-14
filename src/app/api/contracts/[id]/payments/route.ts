import { z } from "zod";
import { and, desc, eq, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { startCheckout } from "@/lib/payments/service";

type Ctx = { params: Promise<{ id: string }> };

/** Payments on this contract, for its client and freelancer (and admins). */
export const GET = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser();
  const id = (await params).id;
  const k = schema.contracts;
  const [c] = await db.select({ id: k.id, clientId: k.clientId, freelancerId: k.freelancerId }).from(k).where(eq(k.id, id));
  if (!c || (![c.clientId, c.freelancerId].includes(user.id) && !user.roles.includes("admin"))) throw new HttpError(404, "Contract not found");
  const p = schema.payments;
  const items = await db.select({ id: p.id, milestoneId: p.milestoneId, amount: p.amount, currency: p.currency, status: p.status, provider: p.provider, createdAt: p.createdAt, verifiedAt: p.verifiedAt })
    .from(p).where(and(eq(p.contractId, id), or(eq(p.status, "completed"), eq(p.status, "refunded")))).orderBy(desc(p.createdAt));
  return ok({ items });
});

/** Client starts a Chapa checkout for one milestone (or the whole fixed-price amount). Returns the Chapa checkout link. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  await limit(`pay:${user.id}`, 20, 3600);
  const { milestoneId } = await body(req, z.object({ milestoneId: z.string().uuid().nullable().default(null) }));
  return ok(await startCheckout((await params).id, milestoneId, user), 201);
});
