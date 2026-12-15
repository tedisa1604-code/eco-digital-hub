import { z } from "zod";
import { and, count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { destroyAllSessions } from "@/lib/auth";
import { audit, notify } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** Grant or remove administrator access. Never on your own account, and never the last administrator. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const id = (await params).id;
  if (id === admin.id) throw new HttpError(409, "You can't change your own staff access");
  // { admin: true|false } (older form) or { role: "admin" | "moderator", grant: true|false }
  const input = await body(req, z.union([z.object({ admin: z.boolean() }), z.object({ role: z.enum(["admin", "moderator"]), grant: z.boolean() })]));
  const role = "role" in input ? input.role : "admin";
  const grant = "role" in input ? input.grant : input.admin;
  const [u] = await db.select({ id: schema.users.id, status: schema.users.status, primaryRole: schema.users.primaryRole }).from(schema.users).where(eq(schema.users.id, id));
  if (!u) throw new HttpError(404, "User not found");
  if (grant) {
    if (u.status !== "active") throw new HttpError(409, "Only active accounts can be given staff access");
    await db.insert(schema.userRoles).values({ userId: id, role }).onConflictDoNothing();
  } else {
    if (u.primaryRole === role) throw new HttpError(409, "This is the account's main role and can't be removed here");
    if (role === "admin") {
      const [{ n }] = await db.select({ n: count() }).from(schema.userRoles).where(eq(schema.userRoles.role, "admin"));
      if (n <= 1) throw new HttpError(409, "There must be at least one administrator");
    }
    await db.delete(schema.userRoles).where(and(eq(schema.userRoles.userId, id), eq(schema.userRoles.role, role)));
  }
  await destroyAllSessions(id); // new permissions apply from the next sign-in
  await audit(admin.id, grant ? "admin.role_granted" : "admin.role_revoked", "user", id, { role });
  await notify(id, "account.role", { title: [role === "admin" ? (grant ? "notif.adminGrantedTitle" : "notif.adminRevokedTitle") : (grant ? "notif.modGrantedTitle" : "notif.modRevokedTitle")] });
  return ok({ role, grant, admin: role === "admin" ? grant : undefined });
});
