import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";
import { myAgency } from "@/lib/agencies";

type Ctx = { params: Promise<{ agencyId: string }> };
/** Accept or decline an agency invitation. You can be active in only one agency. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const agencyId = (await params).agencyId;
  const { accept } = await body(req, z.object({ accept: z.boolean() }));
  if (accept && await myAgency(user.id)) throw new HttpError(409, "Leave your current agency before joining another");
  const [row] = await db.update(schema.agencyMembers).set(accept ? { status: "active", joinedAt: new Date() } : { status: "declined" })
    .where(and(eq(schema.agencyMembers.agencyId, agencyId), eq(schema.agencyMembers.userId, user.id), eq(schema.agencyMembers.status, "invited"))).returning()
    .catch((e) => { if (String(e?.code) === "23505") throw new HttpError(409, "Leave your current agency before joining another"); throw e; });
  if (!row) throw new HttpError(404, "Invitation not found");
  const [ag] = await db.select({ ownerId: schema.agencies.ownerId, name: schema.agencies.name }).from(schema.agencies).where(eq(schema.agencies.id, agencyId));
  await audit(user.id, accept ? "agency.joined" : "agency.declined", "agency", agencyId);
  if (ag) await notify(ag.ownerId, accept ? "agency.joined" : "agency.declined", { title: [accept ? "notif.agencyJoinedTitle" : "notif.agencyDeclinedTitle", { name: user.fullName, agency: ag.name }] }, "/dashboard/agency");
  return ok({ status: row.status });
});
