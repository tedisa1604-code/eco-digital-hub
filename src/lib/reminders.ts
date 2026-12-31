import "server-only";
import { and, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { notify } from "@/lib/audit";
import { runInterviewReminders } from "@/lib/interviews";
import { daytimeInEthiopia, runProfileReminders } from "@/lib/profile-reminders";

/** Reminds both parties once, 2 days before a contract deadline. Safe to run often: each contract is reminded only once. */
export async function runDeadlineReminders() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(new Date());
  const soon = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(new Date(Date.now() + 2 * 864e5));
  const due = await db.select().from(schema.contracts).where(and(
    inArray(schema.contracts.status, ["active", "revision_requested"]), isNull(schema.contracts.deadlineReminderSentAt),
    gte(schema.contracts.deadline, today), lte(schema.contracts.deadline, soon)));
  for (const c of due) {
    // Claim the contract first so two runs at once can't send the reminder twice.
    const claimed = await db.update(schema.contracts).set({ deadlineReminderSentAt: new Date() })
      .where(and(eq(schema.contracts.id, c.id), isNull(schema.contracts.deadlineReminderSentAt))).returning({ id: schema.contracts.id });
    if (!claimed.length) continue;
    for (const uid of [c.clientId, c.freelancerId])
      await notify(uid, "contract.deadline", { title: ["notif.deadlineTitle", { title: c.title }], body: ["notif.deadlineBody", { date: `$d:${c.deadline}` }] }, `/dashboard/contracts/${c.id}`);
  }
  return due.length;
}

let lastRun = 0;
/** Runs the reminders at most once an hour per server; called from the health check that the keep-alive job visits. */
export function maybeRunDeadlineReminders() {
  if (Date.now() - lastRun < 3600_000) return;
  lastRun = Date.now();
  runDeadlineReminders().catch((e) => console.error("[reminders:failed]", e instanceof Error ? e.message : e));
  runInterviewReminders().catch((e) => console.error("[interview-reminders:failed]", e instanceof Error ? e.message : e));
  if (daytimeInEthiopia()) runProfileReminders().catch((e) => console.error("[profile-reminders:failed]", e instanceof Error ? e.message : e));
}
