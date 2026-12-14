import { handler, requireUser } from "@/lib/api";
import { paymentHistory } from "@/lib/payments/history";
import { toCsv, csvResponse } from "@/lib/csv";

/** Downloadable statement (CSV) of the signed-in user's payments. */
export const GET = handler(async () => {
  const user = await requireUser();
  const scope = user.primaryRole === "freelancer" ? "freelancer" : user.primaryRole === "admin" ? "admin" : "client";
  const rows = await paymentHistory(user, scope);
  const out = rows.map((r) => ({
    date: r.verifiedAt ?? r.createdAt, contract: r.contractTitle, milestone: r.milestone ?? "", client: r.client, freelancer: r.freelancer,
    method: r.provider === "manual" ? `transfer: ${r.account ?? ""}` : r.provider, reference: r.reference ?? r.providerReference ?? "",
    status: r.status, currency: r.currency, amount_paid: r.amount, platform_fee: r.feeAmount ?? "", freelancer_receives: r.freelancerNet ?? "",
    refunded_at: r.refundedAt ?? "", refund_reference: r.refundReference ?? "",
  }));
  return csvResponse(toCsv(out), "eco-digital-hub-payments");
});
