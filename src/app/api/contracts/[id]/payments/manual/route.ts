import { handler, ok, requireUser, limit, HttpError } from "@/lib/api";
import { submitManualPayment } from "@/lib/payments/manual";

type Ctx = { params: Promise<{ id: string }> };
/** Client submits a bank / mobile-money transfer receipt (multipart: milestoneId?, accountId, reference, file). */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  await limit(`manualpay:${user.id}`, 20, 3600);
  const form = await req.formData().catch(() => { throw new HttpError(400, "Invalid JSON body"); });
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file received");
  const ms = String(form.get("milestoneId") ?? "");
  const r = await submitManualPayment((await params).id, user, {
    milestoneId: /^[0-9a-f-]{36}$/i.test(ms) ? ms : null, accountId: Number(form.get("accountId")), reference: String(form.get("reference") ?? ""), file,
  });
  return ok(r, 201);
});
