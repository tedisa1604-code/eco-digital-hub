import "server-only";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { ZodError, ZodIssueCode, type ZodErrorMap, type ZodTypeAny, type z } from "zod";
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
  return (issue, ctx) => {
    switch (issue.code) {
      case ZodIssueCode.invalid_type:
        return { message: issue.received === "undefined" || issue.received === "null" ? t("validation.required") : t("validation.invalid") };
      case ZodIssueCode.too_small:
        return { message: issue.type === "string" ? (Number(issue.minimum) <= 1 ? t("validation.required") : t("validation.minChars", { n: Number(issue.minimum) }))
          : issue.type === "array" ? t("validation.minItems", { n: Number(issue.minimum) }) : t("validation.minNumber", { n: Number(issue.minimum) }) };
      case ZodIssueCode.too_big:
        return { message: issue.type === "string" ? t("validation.maxChars", { n: Number(issue.maximum) })
          : issue.type === "array" ? t("validation.maxItems", { n: Number(issue.maximum) }) : t("validation.maxNumber", { n: Number(issue.maximum) }) };
      case ZodIssueCode.invalid_string:
        return { message: issue.validation === "email" ? t("validation.email") : issue.validation === "url" ? t("validation.url") : t("validation.invalid") };
      case ZodIssueCode.invalid_enum_value: case ZodIssueCode.invalid_literal:
        return { message: t("validation.invalidChoice") };
      default:
        return { message: ctx.defaultError };
    }
  };
}

export async function body<T extends ZodTypeAny>(req: Request, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try { json = await req.json(); } catch { throw new HttpError(400, "Invalid JSON body"); }
  return schema.parse(json, { errorMap: localizedErrorMap(await getLocale()) });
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
