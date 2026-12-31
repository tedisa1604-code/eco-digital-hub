import { and, eq, count } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, limit, HttpError, readForm } from "@/lib/api";
import { saveUpload, deleteStored } from "@/lib/storage";
import { PHONE_BLOCKED_FORM, phoneInFileName } from "@/lib/phone-guard";

type Ctx = { params: Promise<{ id: string }> };
async function owned(id: string, uid: string) {
  const [j] = await db.select().from(schema.jobs).where(and(eq(schema.jobs.id, id), eq(schema.jobs.clientId, uid)));
  if (!j) throw new HttpError(404, "Job not found");
  return j;
}

export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"], verified: true });
  const job = await owned((await params).id, user.id);
  await limit(`upload:${user.id}`, 30, 3600);
  const [{ n }] = await db.select({ n: count() }).from(schema.jobAttachments).where(eq(schema.jobAttachments.jobId, job.id));
  if (n >= 5) throw new HttpError(400, "Up to 5 attachments per job");
  const file = (await readForm(req)).get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file received");
  if (phoneInFileName(file.name)) throw new HttpError(422, PHONE_BLOCKED_FORM);
  const stored = await saveUpload(file, `jobs/${job.id}`);
  const [row] = await db.insert(schema.jobAttachments).values({ jobId: job.id, ...stored }).returning();
  return ok({ attachment: { id: row.id, fileName: row.fileName, sizeBytes: row.sizeBytes } }, 201);
});

export const DELETE = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser({ roles: ["client"] });
  const job = await owned((await params).id, user.id);
  const attId = new URL(req.url).searchParams.get("attachmentId") ?? "";
  const [row] = await db.delete(schema.jobAttachments)
    .where(and(eq(schema.jobAttachments.id, attId), eq(schema.jobAttachments.jobId, job.id))).returning();
  if (!row) throw new HttpError(404, "Attachment not found");
  await deleteStored(row.storageKey);
  return ok({ ok: true });
});
