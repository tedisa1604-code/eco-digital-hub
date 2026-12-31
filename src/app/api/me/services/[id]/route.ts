import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { serviceSchema } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";

type Ctx = { params: Promise<{ id: string }> };
const own = async (params: Ctx["params"], userId: string) => {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, "Service not found");
  return and(eq(schema.services.id, id), eq(schema.services.freelancerId, userId));
};

/** Edit a service, or only pause or resume it. Orders already sent keep the price and text they were made with. */
export const PATCH = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const where = await own(params, user.id);
  const input = await body(req, z.union([z.object({ isActive: z.boolean() }).strict(), serviceSchema]));
  if ("title" in input) {
    await assertNoPhone({ title: input.title, description: input.description });
    const [cat] = await db.select({ on: schema.categories.isActive }).from(schema.categories).where(eq(schema.categories.id, input.categoryId));
    if (!cat?.on) throw new HttpError(422, "Choose a category");
  }
  const [row] = await db.update(schema.services).set("title" in input ? { ...input, price: input.price.toFixed(2) } : input).where(where).returning({ id: schema.services.id });
  if (!row) throw new HttpError(404, "Service not found");
  return ok({ ok: true });
});

export const DELETE = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const [row] = await db.delete(schema.services).where(await own(params, user.id)).returning({ id: schema.services.id });
  if (!row) throw new HttpError(404, "Service not found");
  return ok({ ok: true });
});
