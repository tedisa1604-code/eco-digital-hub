import { cookies } from "next/headers";
import { z } from "zod";
import { handler, body, ok } from "@/lib/api";
import { CONSENT_COOKIE, INVITE_COOKIE, REF_CODE } from "@/lib/consent";

/** Saves the visitor's cookie choice. Choosing "essential" also removes the optional invite cookie. */
export const POST = handler(async (req) => {
  const { choice, ref } = await body(req, z.object({ choice: z.enum(["all", "essential"]), ref: z.string().regex(REF_CODE).optional() }));
  const jar = await cookies();
  const base = { path: "/", sameSite: "lax" as const, httpOnly: true, secure: process.env.NODE_ENV === "production" };
  jar.set(CONSENT_COOKIE, choice, { ...base, maxAge: 180 * 86400 });
  if (choice === "essential") jar.delete(INVITE_COOKIE);
  else if (ref && !jar.get(INVITE_COOKIE)) jar.set(INVITE_COOKIE, ref, { ...base, maxAge: 30 * 86400 });
  return ok({ choice });
});
