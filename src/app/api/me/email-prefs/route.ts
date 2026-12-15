import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser } from "@/lib/api";

/** Turn activity emails on or off. Turning them on also clears an old bounce block, so a fixed inbox can receive again. */
export const POST = handler(async (req) => {
  const user = await requireUser();
  const { on } = await body(req, z.object({ on: z.boolean() }));
  await db.update(schema.users).set(on ? { emailNotifications: true, emailSuppressedAt: null, emailSuppressedReason: null } : { emailNotifications: false })
    .where(eq(schema.users.id, user.id));
  return ok({ on });
});
