import { z } from "zod";
import { handler, body, ok, requireUser } from "@/lib/api";
import { reviewManualPayment } from "@/lib/payments/manual";

type Ctx = { params: Promise<{ id: string }> };
/** Admin approves (only after seeing the money in the account) or rejects (with a reason sent to the client) a manual payment. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const { approve, note } = await body(req, z.object({ approve: z.boolean(), note: z.string().trim().max(1000).optional() }));
  return ok({ status: await reviewManualPayment((await params).id, admin, approve, note ?? null) });
});
