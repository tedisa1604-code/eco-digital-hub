import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Admin marks an agency as verified (after checking its registration and team) or removes the badge. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const { verified } = await body(req, z.object({ verified: z.boolean() }));
  const [ag] = await db.update(schema.agencies).set({ verifiedAt: verified ? new Date() : null }).where(eq(schema.agencies.id, (await params).id)).returning();
  if (!ag) throw new HttpError(404, "Agency not found");
  await audit(admin.id, verified ? "admin.agency_verified" : "admin.agency_unverified", "agency", ag.id);
  await notify(ag.ownerId, "agency.verification", { title: [verified ? "notif.agencyVerifiedTitle" : "notif.agencyUnverifiedTitle", { name: ag.name }] }, `/agencies/${ag.id}`);
  return ok({ verified });
});
