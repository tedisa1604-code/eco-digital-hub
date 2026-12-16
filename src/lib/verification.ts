import "server-only";
import { createHash, randomInt } from "node:crypto";
import { HttpError } from "./api";

/**
 * Phone numbers are stored in international form (+2519…). Ethiopian local forms are accepted:
 * 09XXXXXXXX / 07XXXXXXXX, 9XXXXXXXX, 2519XXXXXXXX, +251 9X XXX XXXX.
 */
export function normalizePhone(input: string) {
  let p = input.replace(/[\s\-().]/g, "");
  if (p.startsWith("00")) p = `+${p.slice(2)}`;
  if (/^0[79]\d{8}$/.test(p)) p = `+251${p.slice(1)}`;
  else if (/^[79]\d{8}$/.test(p)) p = `+251${p}`;
  else if (/^251[79]\d{8}$/.test(p)) p = `+${p}`;
  if (!/^\+[1-9]\d{7,14}$/.test(p)) throw new HttpError(422, "Enter a valid phone number, e.g. +251 9XX XXX XXX");
  if (p.startsWith("+251") && !/^\+251[79]\d{8}$/.test(p)) throw new HttpError(422, "Enter a valid phone number, e.g. +251 9XX XXX XXX");
  return p;
}

export const hashPhoneCode = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");
export const newPhoneCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const PHONE_CODE = { minutes: 10, attempts: 5 };

/** Which SMS service sends codes. Nothing is sent (and the feature says it's off) until one is configured. */
type Provider = "twilio" | "africastalking" | "log";
export function smsProvider(): Provider | null {
  const p = process.env.SMS_PROVIDER as Provider | undefined;
  if (p === "twilio" && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM) return p;
  if (p === "africastalking" && process.env.AT_USERNAME && process.env.AT_API_KEY) return p;
  if (p === "log") return p; // development only: prints the message to the server log
  return null;
}

export async function sendSms(to: string, message: string) {
  const provider = smsProvider();
  if (!provider) throw new HttpError(503, "Phone checks by text message aren't switched on yet");
  if (provider === "log") { console.info(`[sms] to ${to}: ${message}`); return; }
  const signal = AbortSignal.timeout(15_000);
  let res: Response;
  if (provider === "twilio") {
    const sid = process.env.TWILIO_ACCOUNT_SID!;
    res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST", signal,
      headers: { Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: to, From: process.env.TWILIO_FROM!, Body: message }),
    });
  } else {
    res = await fetch("https://api.africastalking.com/version1/messaging", {
      method: "POST", signal,
      headers: { apiKey: process.env.AT_API_KEY!, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username: process.env.AT_USERNAME!, to, message, ...(process.env.AT_SENDER_ID ? { from: process.env.AT_SENDER_ID } : {}) }),
    });
  }
  if (!res.ok) {
    console.error(`[sms] ${provider} answered ${res.status}`);
    throw new HttpError(502, "The text message couldn't be sent. Please try again later.");
  }
}

export const ID_FOLDER = "idv";
