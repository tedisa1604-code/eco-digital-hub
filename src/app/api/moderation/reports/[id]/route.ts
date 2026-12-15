import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
const Input = z.object({ status: z.enum(["actioned", "dismissed"]), note: z.string().trim().min(3).max(2000) });

/** Admin or moderator closes a report with a recorded decision; the reporter is told it was reviewed. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const staff = await requireUser({ roles: ["admin", "moderator"] });
  const id = (await params).id;
  const { status, note } = await body(req, Input);
  const [r] = await db.update(schema.reports).set({ status, resolutionNote: note, handledBy: staff.id, handledAt: new Date() })
    .where(and(eq(schema.reports.id, id), eq(schema.reports.status, "open"))).returning();
  if (!r) throw new HttpError(409, "This report was already handled");
  await audit(staff.id, `report.${status}`, "report", id, { note });
  await notify(r.reporterId, "report.reviewed", { title: ["notif.reportReviewedTitle"], body: [status === "actioned" ? "notif.reportActionedBody" : "notif.reportDismissedBody"] }, undefined, false);
  return ok({ status });
});
