import "server-only";
import nodemailer from "nodemailer";
import { createHmac, timingSafeEqual } from "node:crypto";

const configured = !!process.env.SMTP_HOST;
const transport = configured
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      // Fail fast: a blocked port or slow server must never keep a sign-up or reset page waiting.
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
    })
  : null;

export const emailConfigured = () => configured;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Signed one-click unsubscribe link for activity emails (no login needed, can't be forged for another user). */
const unsubSig = (userId: string) => createHmac("sha256", process.env.SESSION_SECRET || "dev-secret").update(`unsub:${userId}`).digest("base64url").slice(0, 32);
export const unsubscribeUrl = (userId: string) => appUrl(`/api/email/unsubscribe?u=${userId}&s=${unsubSig(userId)}`);
export function checkUnsubscribe(userId: string, sig: string) {
  const want = Buffer.from(unsubSig(userId)), got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

export async function sendEmail(to: string, subject: string, text: string, cta?: { label: string; url: string },
  opts: { unsubscribe?: { url: string; text: string } } = {}) {
  const u = opts.unsubscribe;
  const html = `<div style="font-family:system-ui,sans-serif;color:#102A43;max-width:560px">
    <h2 style="color:#087C69">Eco Digital Hub</h2><p>${esc(text).replace(/\n/g, "<br>")}</p>
    ${cta ? `<p><a href="${esc(cta.url)}" style="background:#087C69;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">${esc(cta.label)}</a></p>` : ""}
    ${u ? `<p style="margin-top:24px;font-size:12px;color:#475569"><a href="${esc(u.url)}" style="color:#475569">${esc(u.text)}</a></p>` : ""}
  </div>`;
  if (!transport) {
    // Not configured: log instead of pretending delivery happened.
    console.info(`[email:not-configured] to=${to} subject="${subject}"${cta ? ` link=${cta.url}` : ""}`);
    return { delivered: false };
  }
  try {
    await transport.sendMail({ from: process.env.EMAIL_FROM, to, subject, html,
      text: [text, cta?.url, u && `${u.text}: ${u.url}`].filter(Boolean).join("\n\n"),
      // Lets Gmail/Outlook show their own "Unsubscribe" button (one click, RFC 8058).
      headers: u ? { "List-Unsubscribe": `<${u.url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined });
    return { delivered: true };
  } catch (e) {
    // Never fail the user's action because email is down; the person can use "Resend link" later.
    console.error(`[email:failed] to=${to} subject="${subject}": ${(e as Error).message}`);
    return { delivered: false };
  }
}

export const appUrl = (path: string) => `${process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000"}${path}`;
