import { count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { serviceSchema } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";
import { MAX_SERVICES } from "@/lib/services";
import { audit } from "@/lib/audit";

/** A freelancer publishes a ready-made service. */
export const POST = handler(async (req) => {
  const user = await requireUser({ roles: ["freelancer"], verified: true });
  const input = await body(req, serviceSchema);
  await assertNoPhone({ title: input.title, description: input.description });
  const [[p], [{ n }], [cat]] = await Promise.all([
    db.select({ title: schema.freelancerProfiles.title }).from(schema.freelancerProfiles).where(eq(schema.freelancerProfiles.userId, user.id)),
    db.select({ n: count() }).from(schema.services).where(eq(schema.services.freelancerId, user.id)),
    db.select({ on: schema.categories.isActive }).from(schema.categories).where(eq(schema.categories.id, input.categoryId))]);
  if (!p?.title) throw new HttpError(409, "Finish your profile first, so clients can see who you are");
  if (n >= MAX_SERVICES) throw new HttpError(409, "You can offer up to 20 services");
  if (!cat?.on) throw new HttpError(422, "Choose a category");
  const [row] = await db.insert(schema.services).values({ ...input, price: input.price.toFixed(2), freelancerId: user.id }).returning({ id: schema.services.id });
  await audit(user.id, "service.created", "service", row.id);
  return ok({ id: row.id }, 201);
});
