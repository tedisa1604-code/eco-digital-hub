import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Chapa (https://developer.chapa.co) — server-side only.
 * Payments are only treated as paid after Chapa's own verify API confirms the transaction
 * with the expected amount and currency. Webhooks are just a trigger for that check.
 */
const API = process.env.CHAPA_API_BASE || "https://api.chapa.co/v1";
const key = () => process.env.CHAPA_SECRET_KEY || "";
export const chapaEnabled = () => key().length > 0;
/** Test keys start with CHASECK_TEST-; used to label the checkout as a test in the UI. */
export const chapaTestMode = () => key().startsWith("CHASECK_TEST");

export type InitInput = {
  txRef: string; amount: string; currency: "ETB" | "USD"; email: string; firstName: string; lastName: string;
  title: string; description: string; callbackUrl: string; returnUrl: string;
};

export async function initialize(i: InitInput): Promise<{ checkoutUrl: string }> {
  const res = await fetch(`${API}/transaction/initialize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: i.amount, currency: i.currency, email: i.email, first_name: i.firstName, last_name: i.lastName, tx_ref: i.txRef,
      callback_url: i.callbackUrl, return_url: i.returnUrl,
      // Chapa limits customization text length and characters; keep it short and plain.
      customization: { title: i.title.replace(/[^A-Za-z0-9 .\-_]/g, "").slice(0, 16) || "Eco Digital Hub", description: i.description.replace(/[^A-Za-z0-9 .\-_]/g, "").slice(0, 50) },
    }),
    signal: AbortSignal.timeout(20000),
  });
  const json = await res.json().catch(() => ({}));
  const url = json?.data?.checkout_url;
  if (!res.ok || typeof url !== "string" || !url.startsWith("https://")) {
    console.error("[chapa] initialize failed", res.status, json?.message);
    throw new Error("PAYMENT_INIT_FAILED");
  }
  return { checkoutUrl: url };
}

export type Verified = { status: "success" | "failed" | "pending"; amount: string | null; currency: string | null; reference: string | null; raw: unknown };

export async function verify(txRef: string): Promise<Verified> {
  const res = await fetch(`${API}/transaction/verify/${encodeURIComponent(txRef)}`, {
    headers: { Authorization: `Bearer ${key()}` }, signal: AbortSignal.timeout(20000), cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  const d = json?.data ?? {};
  const s = String(d.status ?? "").toLowerCase();
  return {
    status: res.ok && s === "success" ? "success" : s === "failed" || s === "failed/cancelled" || s === "cancelled" ? "failed" : "pending",
    amount: d.amount != null ? String(d.amount) : null, currency: d.currency ?? null,
    reference: d.reference ?? null, raw: json,
  };
}

/** Chapa signs the webhook body with HMAC-SHA256 (x-chapa-signature) and the secret itself (chapa-signature). One valid header is enough. */
export function validWebhookSignature(rawBody: string, headers: Headers): boolean {
  const secret = process.env.CHAPA_WEBHOOK_SECRET || "";
  if (!secret) return false;
  const same = (a: string, b: string | null) => !!b && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  const ofBody = createHmac("sha256", secret).update(rawBody).digest("hex");
  const ofSecret = createHmac("sha256", secret).update(secret).digest("hex");
  return same(ofBody, headers.get("x-chapa-signature")) || same(ofSecret, headers.get("chapa-signature"));
}

/** Amounts must match to the cent before a payment counts. */
export const sameAmount = (a: string | null, b: string) => a != null && Math.round(Number(a) * 100) === Math.round(Number(b) * 100);
