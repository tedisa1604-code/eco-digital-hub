import { and, eq, count } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, limit, HttpError, readForm } from "@/lib/api";
import { saveUpload } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };
export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { id } = await params;
  await limit(`upload:${user.id}`, 30, 3600);
  const [p] = await db.select().from(schema.portfolios).where(and(eq(schema.portfolios.id, id), eq(schema.portfolios.freelancerId, user.id)));
  if (!p) throw new HttpError(404, "Portfolio item not found");
  const [{ n }] = await db.select({ n: count() }).from(schema.portfolioAttachments).where(eq(schema.portfolioAttachments.portfolioId, id));
  if (n >= 8) throw new HttpError(400, "Up to 8 files per portfolio item");
  const file = (await readForm(req)).get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file received");
  const stored = await saveUpload(file, `portfolio/${user.id}`, { media: true });
  const [row] = await db.insert(schema.portfolioAttachments).values({ portfolioId: id, ...stored }).returning();
  return ok({ attachment: { id: row.id, fileName: row.fileName, mimeType: row.mimeType, sizeBytes: row.sizeBytes } }, 201);
});
