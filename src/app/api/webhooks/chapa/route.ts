import { NextResponse } from "next/server";
import { readText } from "@/lib/api";
import { validWebhookSignature } from "@/lib/payments/chapa";
import { confirmPayment } from "@/lib/payments/service";
import { audit } from "@/lib/audit";

/** Chapa webhook. The signature must be valid, and even then the payload isn't trusted: we re-check with Chapa's verify API. */
export async function POST(req: Request) {
  let raw: string;
  try { raw = await readText(req); } catch { return NextResponse.json({ error: "too large" }, { status: 413 }); }
  if (!validWebhookSignature(raw, req.headers)) return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  let txRef = "";
  try { txRef = String(JSON.parse(raw)?.tx_ref ?? ""); } catch { /* ignore */ }
  if (!txRef) return NextResponse.json({ ok: true }); // payouts and other events carry no tx_ref
  const result = await confirmPayment(txRef);
  await audit(null, "payment.webhook", "payment", undefined, { txRef, result });
  return NextResponse.json({ ok: true, result });
}
