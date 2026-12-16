import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, ok, requireUser, limit, HttpError, readForm } from "@/lib/api";
import { saveUpload, deleteStored } from "@/lib/storage";

export const POST = handler(async (req) => {
  const user = await requireUser();
  await limit(`upload:${user.id}`, 30, 3600);
  const file = (await readForm(req)).get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file received");
  const stored = await saveUpload(file, "avatars", { imagesOnly: true });
  const [old] = await db.select({ key: schema.users.avatarKey }).from(schema.users).where(eq(schema.users.id, user.id));
  const avatarUrl = `/api/files/avatar/${user.id}?v=${Date.now()}`;
  await db.update(schema.users).set({ avatarUrl, avatarKey: stored.storageKey }).where(eq(schema.users.id, user.id));
  if (old?.key) await deleteStored(old.key);
  return ok({ avatarUrl });
});

export const DELETE = handler(async () => {
  const user = await requireUser();
  const [old] = await db.select({ key: schema.users.avatarKey }).from(schema.users).where(eq(schema.users.id, user.id));
  await db.update(schema.users).set({ avatarUrl: null, avatarKey: null }).where(eq(schema.users.id, user.id));
  if (old?.key) await deleteStored(old.key);
  return ok({ ok: true });
});
