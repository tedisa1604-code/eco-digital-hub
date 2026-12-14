import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, HttpError } from "@/lib/api";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Admin confirms a user's email manually (e.g. while no email service is configured). */
export const POST = handler<Ctx>(async (_req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const id = (await params).id;
  const [u] = await db.update(schema.users).set({ emailVerifiedAt: new Date() })
    .where(and(eq(schema.users.id, id), isNull(schema.users.emailVerifiedAt))).returning({ id: schema.users.id });
  if (!u) throw new HttpError(409, "User not found or already verified");
  await audit(admin.id, "admin.email_verified", "user", id);
  await notify(id, "account.verified", { title: ["notif.emailVerifiedTitle"], body: ["notif.emailVerifiedBody"] }, "/dashboard", false);
  return ok({ verified: true });
});
