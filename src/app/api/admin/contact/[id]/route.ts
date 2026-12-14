import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const { status } = await body(req, z.object({ status: z.enum(["open", "in_progress", "resolved", "closed"]) }));
  const id = (await params).id;
  const r = await db.update(schema.contactMessages).set({ status, updatedAt: new Date() }).where(eq(schema.contactMessages.id, id)).returning({ id: schema.contactMessages.id });
  if (!r.length) throw new HttpError(404, "Not found");
  await audit(admin.id, "contact.status", "contact_message", id, { status });
  return ok({ status });
});
