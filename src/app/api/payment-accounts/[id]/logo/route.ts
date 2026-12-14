import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { readStored } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };
/** Public logo for a receiving account (bank or mobile-money brand mark), uploaded by an admin. */
export async function GET(_req: Request, { params }: Ctx) {
  const id = Number((await params).id);
  const [a] = Number.isInteger(id) ? await db.select({ k: schema.paymentAccounts.logoKey, m: schema.paymentAccounts.logoMime }).from(schema.paymentAccounts).where(eq(schema.paymentAccounts.id, id)) : [];
  if (!a?.k || !a.m?.startsWith("image/")) return new Response("Not found", { status: 404 });
  const buf = await readStored(a.k).catch(() => null);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": a.m, "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
