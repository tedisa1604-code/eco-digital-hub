import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { checkUnsubscribe, appUrl } from "@/lib/email";
import { audit } from "@/lib/audit";

/**
 * One-click unsubscribe from activity emails. GET (link in the email) shows a confirmation page;
 * POST is what Gmail/Outlook send for their built-in "Unsubscribe" button (RFC 8058). Account emails continue.
 */
async function unsubscribe(req: Request) {
  const url = new URL(req.url);
  const u = url.searchParams.get("u") ?? "", s = url.searchParams.get("s") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(u) || !checkUnsubscribe(u, s)) return false;
  const r = await db.update(schema.users).set({ emailNotifications: false }).where(eq(schema.users.id, u)).returning({ id: schema.users.id });
  if (r.length) await audit(u, "email.unsubscribed", "user", u);
  return r.length > 0;
}
export async function POST(req: Request) { const ok = await unsubscribe(req); return new Response(null, { status: ok ? 200 : 400 }); }
export async function GET(req: Request) {
  const ok = await unsubscribe(req);
  return Response.redirect(appUrl(ok ? "/unsubscribed" : "/unsubscribed?error=1"), 303);
}
