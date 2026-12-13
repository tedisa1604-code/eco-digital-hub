import "server-only";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { getCurrentUser, type Role, type SessionUser } from "./auth";
import { rateLimit } from "./rate-limit";

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) { super(message); }
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Wraps a route handler: consistent errors, CSRF origin check on mutations, no stack leaks. */
export function handler<C = unknown>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) await assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, details: e.details }, { status: e.status });
      if (e instanceof ZodError) {
        return NextResponse.json({ error: "Validation failed", details: e.flatten().fieldErrors }, { status: 422 });
      }
      console.error("[api] unhandled", req.method, new URL(req.url).pathname, e);
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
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

export async function body<T extends ZodTypeAny>(req: Request, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try { json = await req.json(); } catch { throw new HttpError(400, "Invalid JSON body"); }
  return schema.parse(json);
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
