import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Admin takes a service off the site, or puts it back. */
export const PATCH = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const id = z.string().uuid().safeParse((await params).id);
  const { removed } = await body(req, z.object({ removed: z.boolean() }));
  const [row] = id.success ? await db.update(schema.services).set({ removedByAdmin: removed }).where(eq(schema.services.id, id.data)).returning({ id: schema.services.id }) : [];
  if (!row) throw new HttpError(404, "Service not found");
  await audit(admin.id, removed ? "admin.service_removed" : "admin.service_restored", "service", row.id);
  return ok({ removed });
});
