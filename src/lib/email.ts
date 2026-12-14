import "server-only";
import nodemailer from "nodemailer";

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

export async function sendEmail(to: string, subject: string, text: string, cta?: { label: string; url: string }) {
  const html = `<div style="font-family:system-ui,sans-serif;color:#102A43;max-width:560px">
    <h2 style="color:#087C69">Eco Digital Hub</h2><p>${esc(text).replace(/\n/g, "<br>")}</p>
    ${cta ? `<p><a href="${esc(cta.url)}" style="background:#087C69;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">${esc(cta.label)}</a></p>` : ""}
  </div>`;
  if (!transport) {
    // Not configured: log instead of pretending delivery happened.
    console.info(`[email:not-configured] to=${to} subject="${subject}"${cta ? ` link=${cta.url}` : ""}`);
    return { delivered: false };
  }
  try {
    await transport.sendMail({ from: process.env.EMAIL_FROM, to, subject, text: cta ? `${text}\n\n${cta.url}` : text, html });
    return { delivered: true };
  } catch (e) {
    // Never fail the user's action because email is down; the person can use "Resend link" later.
    console.error(`[email:failed] to=${to} subject="${subject}": ${(e as Error).message}`);
    return { delivered: false };
  }
}

export const appUrl = (path: string) => `${process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000"}${path}`;
