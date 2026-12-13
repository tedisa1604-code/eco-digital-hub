import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Approve or reject a freelancer profile verification. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const id = (await params).id;
  const { approve, notes } = await body(req, z.object({ approve: z.boolean(), notes: z.string().trim().max(2000).optional() }));
  const [fp] = await db.select().from(schema.freelancerProfiles).where(eq(schema.freelancerProfiles.userId, id));
  if (!fp) throw new HttpError(404, "Freelancer profile not found");
  await db.transaction(async (tx) => {
    await tx.update(schema.freelancerProfiles).set({ verifiedAt: approve ? new Date() : null }).where(eq(schema.freelancerProfiles.userId, id));
    await tx.insert(schema.verificationRecords).values({ userId: id, type: "profile", status: approve ? "approved" : "rejected", notes, reviewedBy: admin.id });
  });
  await audit(admin.id, approve ? "admin.freelancer_verified" : "admin.freelancer_verification_rejected", "user", id);
  await notify(id, "account.verification", approve ? "Your profile is verified" : "Profile verification not approved",
    notes ?? (approve ? "A verified badge now shows on your profile." : "Please update your profile and contact support."), "/dashboard/freelancer/profile");
  return ok({ verified: approve });
});
