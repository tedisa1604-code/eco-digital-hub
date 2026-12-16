import "server-only";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { ZodError, type z } from "zod";

type ZodErrorMap = z.core.$ZodErrorMap;
type ZodTypeAny = z.ZodType;
import { getLocale } from "@/i18n/server";
import { tFor, translateError, type Vars } from "@/i18n/translate";
import { getCurrentUser, type Role, type SessionUser } from "./auth";
import { rateLimit } from "./rate-limit";

export class HttpError extends Error {
  /** `i18n` gives a translation key + vars for messages that contain dynamic values; vars written "$t:key" are translated too. */
  constructor(public status: number, message: string, public details?: unknown, public i18n?: [string, Vars]) { super(message); }
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Wraps a route handler: consistent errors, CSRF origin check on mutations, no stack leaks. */
export function handler<C = unknown>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) await assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (e) {
      const locale = await getLocale().catch(() => "en" as const);
      const tr = (m: string) => translateError(locale, m);
      if (e instanceof HttpError) {
        let msg = tr(e.message);
        if (e.i18n) {
          const t = tFor(locale); const [key, vars] = e.i18n;
          msg = t(key, Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === "string" && v.startsWith("$t:") ? t(v.slice(3)) : v])));
        }
        return NextResponse.json({ error: msg, details: e.details }, { status: e.status });
      }
      if (e instanceof ZodError) {
        const fields: Record<string, string[]> = {};
        for (const [k, msgs] of Object.entries(e.flatten().fieldErrors)) fields[k] = (msgs as string[] | undefined ?? []).map(tr);
        return NextResponse.json({ error: tr("Validation failed"), details: fields }, { status: 422 });
      }
      console.error("[api] unhandled", req.method, new URL(req.url).pathname, e);
      return NextResponse.json({ error: tr("Something went wrong") }, { status: 500 });
    }
  };
}

/** CSRF defence: state-changing requests must come from our own origin (cookies are also SameSite=Lax). */
async function assertSameOrigin(req: Request) {
  if (new URL(req.url).pathname.startsWith("/api/webhooks/")) return; // signed by provider instead
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origin || !host) throw new HttpError(403, "Missing origin");
  if (new URL(origin).host !== host) throw new HttpError(403, "Cross-site request blocked");
}

/** Zod messages in the user's language (custom messages in schemas are translated via the errors table). */
export function localizedErrorMap(locale: Parameters<typeof tFor>[0]): ZodErrorMap {
  const t = tFor(locale);
  return (issue) => {
    switch (issue.code) {
      case "invalid_type":
        return issue.input === undefined || issue.input === null ? t("validation.required") : t("validation.invalid");
      case "too_small": {
        const n = Number(issue.minimum);
        return issue.origin === "string" ? (n <= 1 ? t("validation.required") : t("validation.minChars", { n }))
          : issue.origin === "array" ? t("validation.minItems", { n }) : t("validation.minNumber", { n });
      }
      case "too_big": {
        const n = Number(issue.maximum);
        return issue.origin === "string" ? t("validation.maxChars", { n })
          : issue.origin === "array" ? t("validation.maxItems", { n }) : t("validation.maxNumber", { n });
      }
      case "invalid_format":
        return issue.format === "email" ? t("validation.email") : issue.format === "url" ? t("validation.url") : t("validation.invalid");
      case "invalid_value":
        return t("validation.invalidChoice");
      default:
        return undefined; // keep the schema's own (translated later) or Zod's default message
    }
  };
}

/** Largest JSON body any API route accepts (uploads use their own multipart limits). */
export const MAX_JSON_BYTES = 1_000_000;

export async function body<T extends ZodTypeAny>(req: Request, schema: T): Promise<z.infer<T>> {
  const json = await readJson(req);
  return schema.parse(json, { error: localizedErrorMap(await getLocale()) });
}

/** Largest multipart upload request: the biggest allowed media file plus room for the other form fields. */
export const MAX_FORM_BYTES = (Number(process.env.MAX_MEDIA_MB ?? 25) + 1) * 1024 * 1024;

/** Rejects a multipart request whose declared size is over the limit before it is read into memory. */
export async function readForm(req: Request, max = MAX_FORM_BYTES): Promise<FormData> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (!declared || declared > max) throw new HttpError(413, "Request is too large");
  return req.formData().catch(() => { throw new HttpError(400, "Invalid form data"); });
}

/** Reads a raw text body (for signed webhooks) with the same size cap as JSON. */
export async function readText(req: Request, max = MAX_JSON_BYTES): Promise<string> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > max) throw new HttpError(413, "Request is too large");
  if (!req.body) return "";
  const reader = req.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel().catch(() => {}); throw new HttpError(413, "Request is too large"); }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Reads a JSON body but stops at MAX_JSON_BYTES, so a huge request can't exhaust the server's memory. */
export async function readJson(req: Request, max = MAX_JSON_BYTES): Promise<unknown> {
  const text = await readText(req, max);
  try { return JSON.parse(text); } catch { throw new HttpError(400, "Invalid JSON body"); }
}

export async function requireUser(opts: { roles?: Role[]; verified?: boolean } = {}): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Please log in");
  if (opts.roles && !opts.roles.some((r) => user.roles.includes(r))) throw new HttpError(403, "You don't have access to this");
  if (opts.verified && !user.emailVerified) throw new HttpError(403, "Please verify your email address first");
  return user;
}

export async function limit(key: string, max: number, windowSec: number) {
  if (!(await rateLimit(key, max, windowSec))) throw new HttpError(429, "Too many attempts. Please wait and try again.");
}
