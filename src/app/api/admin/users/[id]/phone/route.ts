import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { normalizePhone } from "@/lib/verification";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
/** For when text messages aren't set up: an administrator calls the member's number and confirms it by hand (or removes it). */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "User not found");
  const { verified } = await body(req, z.object({ verified: z.boolean() }));
  const [u] = await db.select({ phone: schema.users.phone }).from(schema.users).where(eq(schema.users.id, id));
  if (!u) throw new HttpError(404, "User not found");
  if (verified && !u.phone) throw new HttpError(422, "This member hasn't added a phone number");
  const phone = verified ? normalizePhone(u.phone!) : null;
  await db.update(schema.users).set(verified ? { phone, phoneVerifiedAt: new Date(), phoneVerifiedNumber: phone } : { phoneVerifiedAt: null, phoneVerifiedNumber: null })
    .where(eq(schema.users.id, id));
  await audit(admin.id, verified ? "admin.phone_verified" : "admin.phone_unverified", "user", id, { method: "call" });
  return ok({ verified });
});
