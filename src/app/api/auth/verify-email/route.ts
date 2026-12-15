import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, limit, HttpError } from "@/lib/api";
import { clientIp, consumeAuthToken } from "@/lib/auth";
import { audit, notify } from "@/lib/audit";

export const POST = handler(async (req) => {
  await limit(`verify:${await clientIp()}`, 20, 3600);
  const { token } = await body(req, z.object({ token: z.string().min(20).max(200) }));
  const userId = await consumeAuthToken(token, "email_verification");
  if (!userId) throw new HttpError(400, "This verification link is invalid or has expired");
  const [before] = await db.select({ verified: schema.users.emailVerifiedAt, referredBy: schema.users.referredBy, name: schema.users.fullName })
    .from(schema.users).where(eq(schema.users.id, userId));
  await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, userId));
  await audit(userId, "user.email_verified", "user", userId);
  await notify(userId, "account.verified", { title: ["notif.emailVerifiedTitle"], body: ["notif.emailVerifiedBody"] }, "/dashboard", false);
  // An invite counts once the friend confirms their email: tell the member who invited them.
  if (before && !before.verified && before.referredBy)
    await notify(before.referredBy, "referral.joined", { title: ["notif.referralTitle"], body: ["notif.referralBody", { name: before.name.split(" ")[0] }] }, "/dashboard/invite");
  return ok({ ok: true });
});
