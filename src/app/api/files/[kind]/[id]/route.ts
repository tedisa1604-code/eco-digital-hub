import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, HttpError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { fileResponse, readStored } from "@/lib/storage";

type Ctx = { params: Promise<{ kind: string; id: string }> };
const UUID = /^[0-9a-f-]{36}$/i;

/** All private files go through here so access is checked on every download. */
export const GET = handler<Ctx>(async (req, { params }) => {
  const { kind, id } = await params;
  if (!UUID.test(id)) throw new HttpError(404, "Not found");
  const user = await getCurrentUser();
  const isAdmin = !!user?.roles.includes("admin");

  if (kind === "avatar") {
    const [u] = await db.select({ key: schema.users.avatarKey }).from(schema.users).where(eq(schema.users.id, id));
    if (!u?.key) throw new HttpError(404, "Not found");
    const ext = u.key.split(".").pop();
    return fileResponse(await readStored(u.key), ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg", "avatar." + ext, true);
  }
  if (kind === "portfolio") {
    const [f] = await db.select().from(schema.portfolioAttachments).where(eq(schema.portfolioAttachments.id, id));
    if (!f) throw new HttpError(404, "Not found");
    const show = /^(image|audio|video)\//.test(f.mimeType); // shown in the page; documents download
    return fileResponse(await readStored(f.storageKey), f.mimeType, f.fileName, show, req.headers.get("range"));
  }
  if (kind === "job") {
    if (!user) throw new HttpError(401, "Please log in");
    const [row] = await db.select({ f: schema.jobAttachments, job: schema.jobs }).from(schema.jobAttachments)
      .innerJoin(schema.jobs, eq(schema.jobs.id, schema.jobAttachments.jobId)).where(eq(schema.jobAttachments.id, id));
    if (!row) throw new HttpError(404, "Not found");
    const visible = row.job.clientId === user.id || isAdmin || (row.job.status === "open" && !row.job.removedByAdmin);
    if (!visible) throw new HttpError(404, "Not found");
    return fileResponse(await readStored(row.f.storageKey), row.f.mimeType, row.f.fileName);
  }
  if (kind === "submission") {
    if (!user) throw new HttpError(401, "Please log in");
    const [row] = await db.select({ s: schema.workSubmissions, c: schema.contracts }).from(schema.workSubmissions)
      .innerJoin(schema.contracts, eq(schema.contracts.id, schema.workSubmissions.contractId)).where(eq(schema.workSubmissions.id, id));
    if (!row?.s.storageKey || (row.c.clientId !== user.id && row.c.freelancerId !== user.id && !isAdmin)) throw new HttpError(404, "Not found");
    return fileResponse(await readStored(row.s.storageKey), row.s.mimeType ?? "application/octet-stream", row.s.fileName ?? "file");
  }
  if (kind === "message") {
    if (!user) throw new HttpError(401, "Please log in");
    const [row] = await db.select({ m: schema.messages, cv: schema.conversations }).from(schema.messages)
      .innerJoin(schema.conversations, eq(schema.conversations.id, schema.messages.conversationId)).where(eq(schema.messages.id, id));
    if (!row?.m.attachmentKey || (row.cv.clientId !== user.id && row.cv.freelancerId !== user.id && !isAdmin)) throw new HttpError(404, "Not found");
    return fileResponse(await readStored(row.m.attachmentKey), row.m.attachmentMime ?? "application/octet-stream", row.m.attachmentName ?? "file");
  }
  throw new HttpError(404, "Not found");
});
