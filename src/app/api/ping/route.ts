import { maybeRunDeadlineReminders } from "@/lib/reminders";

export const dynamic = "force-dynamic";
/** Keep-awake visit: answers without using the database, except for the reminders once an hour. /api/health checks the database too. */
export async function GET() {
  maybeRunDeadlineReminders();
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
