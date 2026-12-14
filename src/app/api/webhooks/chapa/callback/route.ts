import { NextResponse } from "next/server";
import { confirmPayment } from "@/lib/payments/service";

/** Chapa's callback_url (GET ?trx_ref=…). It only triggers a server-side verify; nothing in the request is trusted. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const txRef = (u.searchParams.get("trx_ref") ?? u.searchParams.get("tx_ref") ?? "").slice(0, 100);
  if (!/^edh-[A-Za-z0-9_-]+$/.test(txRef)) return NextResponse.json({ ok: false }, { status: 400 });
  return NextResponse.json({ ok: true, result: await confirmPayment(txRef) });
}
