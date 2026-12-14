import { and, isNull, inArray, lte, gte, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, HttpError } from "@/lib/api";
import { notify } from "@/lib/audit";
import { timingSafeEqual } from "node:crypto";

/** Call daily from a scheduler with `Authorization: Bearer $CRON_SECRET`. Reminds both parties 2 days before a deadline. */
export const GET = handler(async (req) => {
  const secret = process.env.CRON_SECRET ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (secret.length < 16 || got.length !== secret.length || !timingSafeEqual(Buffer.from(got), Buffer.from(secret))) throw new HttpError(401, "Unauthorized");
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
  const due = await db.select().from(schema.contracts).where(and(
    inArray(schema.contracts.status, ["active", "revision_requested"]), isNull(schema.contracts.deadlineReminderSentAt),
    gte(schema.contracts.deadline, today), lte(schema.contracts.deadline, soon)));
  for (const c of due) {
    for (const uid of [c.clientId, c.freelancerId])
      await notify(uid, "contract.deadline", { title: ["notif.deadlineTitle", { title: c.title }], body: ["notif.deadlineBody", { date: `$d:${c.deadline}` }] }, `/dashboard/contracts/${c.id}`);
    await db.update(schema.contracts).set({ deadlineReminderSentAt: new Date() }).where(eq(schema.contracts.id, c.id));
  }
  return ok({ reminded: due.length });
});
