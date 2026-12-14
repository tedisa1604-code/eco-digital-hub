import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { destroyAllSessions } from "@/lib/auth";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const id = (await params).id;
  if (id === admin.id) throw new HttpError(409, "You can't change your own account status");
  const { status, reason } = await body(req, z.object({ status: z.enum(["active", "suspended", "deactivated"]), reason: z.string().trim().max(1000).optional() }));
  const [u] = await db.update(schema.users).set({ status }).where(eq(schema.users.id, id)).returning();
  if (!u) throw new HttpError(404, "User not found");
  if (status !== "active") await destroyAllSessions(id);
  await audit(admin.id, `admin.user_${status}`, "user", id, { reason });
  if (status === "active") await notify(id, "account.reactivated", { title: ["notif.accountReactivatedTitle"], raw: reason });
  return ok({ status });
});
