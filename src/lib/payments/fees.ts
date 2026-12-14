import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/**
 * Service-fee quote for one payment, from the admin's active Platform Fees.
 * The client pays the item amount plus the client fee; the freelancer's share is the item amount minus the freelancer fee.
 * Everything is rounded to the cent; the platform's total fee is exactly total − freelancerNet.
 */
export async function feeQuote(base: string | number) {
  const fees = await db.select().from(schema.platformFees).where(eq(schema.platformFees.isActive, true));
  const pct = (role: "client" | "freelancer") => fees.filter((f) => f.appliesTo === role).reduce((s, f) => s + Number(f.percent), 0);
  const cents = Math.round(Number(base) * 100);
  const clientPct = pct("client"), freelancerPct = pct("freelancer");
  const clientFee = Math.round((cents * clientPct) / 100);
  const freelancerFee = Math.round((cents * freelancerPct) / 100);
  const s = (c: number) => (c / 100).toFixed(2);
  return {
    base: s(cents), clientPct, freelancerPct, clientFee: s(clientFee), freelancerFee: s(freelancerFee),
    total: s(cents + clientFee), freelancerNet: s(cents - freelancerFee), platformFee: s(clientFee + freelancerFee),
  };
}
