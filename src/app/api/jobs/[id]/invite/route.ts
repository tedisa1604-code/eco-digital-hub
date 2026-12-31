import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { getJob } from "@/lib/jobs";
import { audit, notify } from "@/lib/audit";
import { assertNoPhone } from "@/lib/no-phone";

type Ctx = { params: Promise<{ id: string }> };
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  await limit(`invite:${user.id}`, 50, 86400);
  const data = await getJob((await params).id, user);
  if (!data?.isOwner || data.job.status !== "open") throw new HttpError(409, "Only your open jobs can receive invitations");
  const input = await body(req, z.object({ freelancerId: z.string().uuid(), message: z.string().trim().max(2000).optional() }));
  await assertNoPhone({ message: input.message });
  const [fl] = await db.select().from(schema.userRoles)
    .where(and(eq(schema.userRoles.userId, input.freelancerId), eq(schema.userRoles.role, "freelancer")));
  if (!fl) throw new HttpError(404, "Freelancer not found");
  const [inv] = await db.insert(schema.invitations).values({ jobId: data.job.id, clientId: user.id, freelancerId: input.freelancerId, message: input.message })
    .onConflictDoNothing().returning();
  if (!inv) throw new HttpError(409, "You've already invited this freelancer");
  await audit(user.id, "invitation.sent", "invitation", inv.id);
  await notify(input.freelancerId, "invitation.new", { title: ["notif.inviteTitle", { title: data.job.title }], body: input.message ? undefined : ["notif.inviteBody", { name: user.fullName }], raw: input.message }, `/jobs/${data.job.id}`);
  return ok({ invitation: { id: inv.id } }, 201);
});
