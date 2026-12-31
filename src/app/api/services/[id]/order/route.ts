import { db, schema } from "@/db";
import { handler, body, limit, ok, requireUser, HttpError } from "@/lib/api";
import { addisToday, serviceOrderSchema } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";
import { getService } from "@/lib/services";
import { ensureConversation } from "@/lib/contracts";
import { blockedBetween } from "@/lib/safety";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** A client orders a service. This makes the same contract offer as hiring from a proposal: the freelancer accepts first, then the client pays. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  await limit(`service-order:${user.id}`, 20, 86400);
  const s = await getService((await params).id, null);
  if (!s) throw new HttpError(404, "Service not found");
  if (s.freelancerId === user.id) throw new HttpError(422, "You can't order your own service");
  const input = await body(req, serviceOrderSchema);
  await assertNoPhone({ brief: input.brief });
  if (Number(s.price) !== input.price || s.currency !== input.currency) throw new HttpError(409, "The price of this service has changed. Reload the page to see the new price.");
  if (await blockedBetween(user.id, s.freelancerId)) throw new HttpError(403, "You can't order from this freelancer");
  const deadline = new Date(Date.parse(addisToday()) + s.deliveryDays * 86_400_000).toISOString().slice(0, 10);
  const [c] = await db.insert(schema.contracts).values({
    serviceId: s.id, clientId: user.id, freelancerId: s.freelancerId, title: s.title, description: input.brief,
    amount: s.price, currency: s.currency, paymentType: "fixed", deadline, deliverables: s.description, revisions: s.revisions,
  }).onConflictDoNothing().returning({ id: schema.contracts.id, amount: schema.contracts.amount });
  if (!c) throw new HttpError(409, "You already sent an order for this service. Wait for the freelancer's answer.");
  await ensureConversation(user.id, s.freelancerId, null);
  await audit(user.id, "service.ordered", "contract", c.id, { serviceId: s.id, amount: c.amount, currency: s.currency });
  await notify(s.freelancerId, "contract.offer", { title: ["notif.offerTitle", { title: s.title }], body: ["notif.offerBody", { name: user.fullName }] }, `/dashboard/contracts/${c.id}`);
  return ok({ contract: { id: c.id } }, 201);
});
