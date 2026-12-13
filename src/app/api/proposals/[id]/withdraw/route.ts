import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
export const POST = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const [row] = await db.update(schema.proposals).set({ status: "withdrawn" })
    .where(and(eq(schema.proposals.id, (await params).id), eq(schema.proposals.freelancerId, user.id),
      inArray(schema.proposals.status, ["submitted", "viewed", "shortlisted", "interviewing"])))
    .returning();
  if (!row) throw new HttpError(409, "This proposal can't be withdrawn");
  await audit(user.id, "proposal.withdrawn", "proposal", row.id);
  return ok({ status: "withdrawn" });
});
