import { handler, ok, HttpError } from "@/lib/api";
import { timingSafeEqual } from "node:crypto";
import { runDeadlineReminders } from "@/lib/reminders";
import { runInterviewReminders } from "@/lib/interviews";
import { runProfileReminders } from "@/lib/profile-reminders";

/** Optional manual trigger with `Authorization: Bearer $CRON_SECRET`. Reminders also run hourly via /api/health. */
export const GET = handler(async (req) => {
  const secret = process.env.CRON_SECRET ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (secret.length < 16 || got.length !== secret.length || !timingSafeEqual(Buffer.from(got), Buffer.from(secret))) throw new HttpError(401, "Unauthorized");
  return ok({ reminded: await runDeadlineReminders(), interviews: await runInterviewReminders(), profiles: await runProfileReminders() });
});
