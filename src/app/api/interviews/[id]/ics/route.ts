import { NextResponse } from "next/server";
import { handler, requireUser, HttpError } from "@/lib/api";
import { interviewWithParties, ics } from "@/lib/interviews";

type Ctx = { params: Promise<{ id: string }> };
/** Calendar file for the interview (opens in Google Calendar, Outlook, or the phone's calendar). Only the two people involved. */
export const GET = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser();
  const r = await interviewWithParties((await params).id);
  if (!r || !r.i.scheduledAt || (r.clientId !== user.id && r.freelancerId !== user.id)) throw new HttpError(404, "Interview not found");
  const how = r.i.meetingType === "video" ? "Video call" : r.i.meetingType === "phone" ? "Phone call" : "In person";
  const body = ics({ id: r.i.id, start: r.i.scheduledAt, minutes: r.i.durationMinutes, title: r.jobTitle, details: `${how}: ${r.i.meetingDetails ?? ""}\n${r.i.notes ?? ""}`.trim() });
  return new NextResponse(body, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="interview.ics"`, "Cache-Control": "private, no-store" } });
});
