import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";
import { interviewWithParties, whenText } from "@/lib/interviews";

type Ctx = { params: Promise<{ id: string }> };
const Input = z.object({ action: z.enum(["accept", "decline", "cancel", "complete"]), note: z.string().trim().max(500).optional() });

/** Freelancer accepts or declines; either side can cancel; the client marks it done. Everything is notified and logged. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const id = (await params).id;
  const { action, note } = await body(req, Input);
  const r = await interviewWithParties(id);
  if (!r || (r.clientId !== user.id && r.freelancerId !== user.id)) throw new HttpError(404, "Interview not found");
  if (r.i.status !== "scheduled") throw new HttpError(409, "This interview is already closed");
  const isClient = r.clientId === user.id;
  const other = isClient ? r.freelancerId : r.clientId;
  if ((action === "accept" || action === "decline") && isClient) throw new HttpError(403, "Only the freelancer can answer the invitation");
  if (action === "complete" && !isClient) throw new HttpError(403, "Only the client can mark the interview as done");
  if (action === "decline" && !note) throw new HttpError(422, "Add a short note, for example a time that suits you better");
  const set = action === "accept" ? { response: "accepted" } : action === "decline" ? { response: "declined", responseNote: note }
    : action === "cancel" ? { status: "cancelled" as const, responseNote: note ?? null } : { status: "completed" as const };
  const [u] = await db.update(schema.interviews).set(set).where(and(eq(schema.interviews.id, id), eq(schema.interviews.status, "scheduled"))).returning({ id: schema.interviews.id });
  if (!u) throw new HttpError(409, "This interview is already closed");
  await audit(user.id, `interview.${action}`, "interview", id, note ? { note } : undefined);
  if (action !== "complete")
    await notify(other, `interview.${action}`, { title: [`notif.interview_${action}Title`, { title: r.jobTitle }], body: [`notif.interview_${action}Body`, { when: whenText(r.i.scheduledAt!), note: note ?? "" }] }, "/dashboard/interviews");
  return ok({ ok: true });
});
