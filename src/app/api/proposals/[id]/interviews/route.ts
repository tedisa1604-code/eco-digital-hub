import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";
import { fromAddisLocal, whenText } from "@/lib/interviews";

type Ctx = { params: Promise<{ id: string }> };
const Input = z.object({
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a date and time"),
  durationMinutes: z.coerce.number().int().refine((n) => [15, 30, 45, 60, 90].includes(n)).default(30),
  meetingType: z.enum(["video", "phone", "in_person"]),
  meetingDetails: z.string().trim().min(3, "Add the meeting link, phone number or address").max(500),
  notes: z.string().trim().max(2000).optional(),
});

/** The client schedules an interview for a proposal on their job. The proposal moves to "interviewing" and the freelancer is asked to confirm. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  await limit(`interview:${user.id}`, 30, 3600);
  const id = (await params).id;
  const input = await body(req, Input);
  const at = fromAddisLocal(input.scheduledAt);
  if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 15 * 60_000) throw new HttpError(422, "Pick a time at least 15 minutes from now");
  if (at.getTime() > Date.now() + 90 * 86400_000) throw new HttpError(422, "Pick a time within the next 90 days");
  if (input.meetingType === "video" && !/^https:\/\/\S+$/.test(input.meetingDetails)) throw new HttpError(422, "Add the video meeting link (starting with https://)");
  const [p] = await db.select({ id: schema.proposals.id, status: schema.proposals.status, freelancerId: schema.proposals.freelancerId, clientId: schema.jobs.clientId, title: schema.jobs.title })
    .from(schema.proposals).innerJoin(schema.jobs, eq(schema.jobs.id, schema.proposals.jobId)).where(eq(schema.proposals.id, id));
  if (!p || p.clientId !== user.id) throw new HttpError(404, "Proposal not found");
  if (["rejected", "withdrawn", "accepted"].includes(p.status)) throw new HttpError(409, "This proposal is closed");
  const [iv] = await db.transaction(async (tx) => {
    await tx.update(schema.proposals).set({ status: "interviewing" }).where(and(eq(schema.proposals.id, id)));
    return tx.insert(schema.interviews).values({ proposalId: id, scheduledAt: at, durationMinutes: input.durationMinutes, meetingType: input.meetingType,
      meetingDetails: input.meetingDetails, notes: input.notes || null, createdBy: user.id }).returning();
  });
  await audit(user.id, "interview.scheduled", "interview", iv.id, { proposalId: id, at: at.toISOString() });
  await notify(p.freelancerId, "interview.invited", { title: ["notif.interviewInvitedTitle", { title: p.title }], body: ["notif.interviewInvitedBody", { when: whenText(at) }] }, "/dashboard/interviews");
  return ok({ interview: { id: iv.id } }, 201);
});
