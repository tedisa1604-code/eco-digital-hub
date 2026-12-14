import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, requireUser, HttpError } from "@/lib/api";
import { fileResponse, readStored } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };
/** The receipt a client uploaded. Only that client and admins can see it (it may show personal banking details). */
export const GET = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser();
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, (await params).id));
  if (!p?.proofKey || (p.payerId !== user.id && !user.roles.includes("admin"))) throw new HttpError(404, "Not found");
  return fileResponse(await readStored(p.proofKey), p.proofMime ?? "application/octet-stream", p.proofName ?? "receipt", true);
});
