import { desc, eq, count } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { portfolioSchema } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";

export const GET = handler(async () => {
  const user = await requireUser({ roles: ["freelancer"] });
  const items = await db.query.portfolios.findMany({
    where: eq(schema.portfolios.freelancerId, user.id), orderBy: desc(schema.portfolios.createdAt),
  });
  return ok({ items });
});

export const POST = handler(async (req) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const input = await body(req, portfolioSchema);
  await assertNoPhone({ title: input.title, description: input.description, url: input.url });
  const [{ n }] = await db.select({ n: count() }).from(schema.portfolios).where(eq(schema.portfolios.freelancerId, user.id));
  if (n >= 30) throw new HttpError(400, "Portfolio limit reached (30 items)");
  const [item] = await db.insert(schema.portfolios).values({ freelancerId: user.id, ...input }).returning();
  return ok({ item }, 201);
});
