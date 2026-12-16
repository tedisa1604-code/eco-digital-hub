import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { idDecisionSchema } from "@/lib/validators";
import { deleteStored } from "@/lib/storage";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Approve or reject an ID check. Either way, the pictures are deleted straight after: only the decision is kept. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Not found");
  const { approve, reason } = await body(req, idDecisionSchema);
  if (!approve && (!reason || reason.length < 5)) throw new HttpError(422, "Explain why the ID wasn't accepted");
  const [v] = await db.select().from(schema.idVerifications).where(and(eq(schema.idVerifications.id, id), eq(schema.idVerifications.status, "pending")));
  if (!v) throw new HttpError(404, "Not found");
  await db.transaction(async (tx) => {
    await tx.update(schema.idVerifications).set({ status: approve ? "approved" : "rejected", rejectReason: approve ? null : reason, reviewedBy: admin.id, reviewedAt: new Date(),
      frontKey: null, frontMime: null, backKey: null, backMime: null, selfieKey: null, selfieMime: null }).where(eq(schema.idVerifications.id, v.id));
    if (approve) await tx.update(schema.users).set({ idVerifiedAt: new Date() }).where(eq(schema.users.id, v.userId));
  });
  await Promise.all([v.frontKey, v.backKey, v.selfieKey].filter((k): k is string => !!k).map((k) => deleteStored(k).catch(() => undefined)));
  await audit(admin.id, approve ? "admin.id_approved" : "admin.id_rejected", "user", v.userId, { verificationId: v.id });
  await notify(v.userId, approve ? "verify.id_approved" : "verify.id_rejected", approve
    ? { title: ["notif.idApprovedTitle"], body: ["notif.idApprovedBody"] }
    : { title: ["notif.idRejectedTitle"], body: ["notif.idRejectedBody", { reason: reason ?? "" }] }, "/dashboard/verification");
  return ok({ status: approve ? "approved" : "rejected" });
});
