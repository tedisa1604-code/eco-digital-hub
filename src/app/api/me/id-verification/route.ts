import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, limit, HttpError, readForm } from "@/lib/api";
import { saveUpload, deleteStored } from "@/lib/storage";
import { ID_DOC_TYPES } from "@/lib/validators";
import { ID_FOLDER } from "@/lib/verification";
import { audit, notifyAdmins } from "@/lib/audit";

/** Latest ID check (status only; the pictures are never sent back to the member). */
export const GET = handler(async () => {
  const user = await requireUser();
  const [v] = await db.select({ id: schema.idVerifications.id, status: schema.idVerifications.status, docType: schema.idVerifications.docType,
    rejectReason: schema.idVerifications.rejectReason, createdAt: schema.idVerifications.createdAt, reviewedAt: schema.idVerifications.reviewedAt })
    .from(schema.idVerifications).where(eq(schema.idVerifications.userId, user.id)).orderBy(desc(schema.idVerifications.createdAt)).limit(1);
  return ok({ verification: v ?? null });
});

/** Upload an ID (front, optional back) and a selfie holding it. Pictures only; an administrator checks them by hand. */
export const POST = handler(async (req) => {
  const user = await requireUser();
  await limit(`idv:${user.id}`, 5, 86400);
  const [me] = await db.select({ idVerifiedAt: schema.users.idVerifiedAt }).from(schema.users).where(eq(schema.users.id, user.id));
  if (me?.idVerifiedAt) throw new HttpError(409, "Your ID is already verified");
  const [pending] = await db.select({ id: schema.idVerifications.id }).from(schema.idVerifications)
    .where(and(eq(schema.idVerifications.userId, user.id), eq(schema.idVerifications.status, "pending")));
  if (pending) throw new HttpError(409, "Your ID is already waiting for review");
  const form = await readForm(req);
  const docType = String(form.get("docType") ?? "");
  const nameOnDoc = String(form.get("nameOnDoc") ?? "").trim();
  if (!(ID_DOC_TYPES as readonly string[]).includes(docType)) throw new HttpError(422, "Choose the type of document");
  if (nameOnDoc.length < 2 || nameOnDoc.length > 120) throw new HttpError(422, "Enter your name exactly as it appears on the document");
  const pick = (k: string) => { const f = form.get(k); return f instanceof File && f.size > 0 ? f : null; };
  const front = pick("front"), back = pick("back"), selfie = pick("selfie");
  if (!front || !selfie) throw new HttpError(422, "Add a photo of the front of your ID and a selfie holding it");
  const saved: string[] = [];
  try {
    const folder = `${ID_FOLDER}/${user.id}`;
    const f = await saveUpload(front, folder, { imagesOnly: true }); saved.push(f.storageKey);
    const b = back ? await saveUpload(back, folder, { imagesOnly: true }) : null; if (b) saved.push(b.storageKey);
    const s = await saveUpload(selfie, folder, { imagesOnly: true }); saved.push(s.storageKey);
    const [v] = await db.insert(schema.idVerifications).values({ userId: user.id, docType, nameOnDoc,
      frontKey: f.storageKey, frontMime: f.mimeType, backKey: b?.storageKey, backMime: b?.mimeType, selfieKey: s.storageKey, selfieMime: s.mimeType }).returning({ id: schema.idVerifications.id });
    await audit(user.id, "user.id_submitted", "user", user.id, { verificationId: v.id, docType });
    await notifyAdmins("admin.id_submitted", { title: ["notif.idSubmittedTitle"], body: ["notif.idSubmittedBody", { name: user.fullName }] }, "/admin/verifications");
    return ok({ verification: { id: v.id, status: "pending" } }, 201);
  } catch (e) {
    await Promise.all(saved.map((k) => deleteStored(k).catch(() => undefined)));
    throw e;
  }
});
