import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { portfolioSchema } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";
import { deleteStored } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };
const own = (id: string, uid: string) => and(eq(schema.portfolios.id, id), eq(schema.portfolios.freelancerId, uid));

export const PATCH = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { id } = await params;
  const input = await body(req, portfolioSchema);
  await assertNoPhone({ title: input.title, description: input.description, url: input.url });
  const [item] = await db.update(schema.portfolios).set(input).where(own(id, user.id)).returning();
  if (!item) throw new HttpError(404, "Portfolio item not found");
  return ok({ item });
});

export const DELETE = handler<Ctx>(async (_req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { id } = await params;
  const files = await db.select().from(schema.portfolioAttachments).where(eq(schema.portfolioAttachments.portfolioId, id));
  const [gone] = await db.delete(schema.portfolios).where(own(id, user.id)).returning();
  if (!gone) throw new HttpError(404, "Portfolio item not found");
  await Promise.all(files.map((f) => deleteStored(f.storageKey)));
  return ok({ ok: true });
});
