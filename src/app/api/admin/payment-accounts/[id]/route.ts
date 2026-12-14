import { eq } from "drizzle-orm";
import { handler, ok, requireUser, HttpError } from "@/lib/api";
import { db, schema } from "@/db";
import { saveUpload, deleteStored } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { accountFields } from "../fields";

type Ctx = { params: Promise<{ id: string }> };
/** Edit an account (multipart, same fields as create), or just switch it on/off (multipart with only isActive). */
export const PATCH = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const id = Number((await params).id);
  const [cur] = Number.isInteger(id) ? await db.select().from(schema.paymentAccounts).where(eq(schema.paymentAccounts.id, id)) : [];
  if (!cur) throw new HttpError(404, "Not found");
  const form = await req.formData().catch(() => { throw new HttpError(400, "Invalid JSON body"); });
  if (form.has("isActive") && !form.has("provider")) {
    const isActive = form.get("isActive") === "true";
    await db.update(schema.paymentAccounts).set({ isActive }).where(eq(schema.paymentAccounts.id, id));
    await audit(admin.id, isActive ? "payment_account.enabled" : "payment_account.disabled", "payment_account", String(id));
    return ok({ isActive });
  }
  const v = accountFields(form);
  const logo = form.get("logo");
  const l = logo instanceof File && logo.size > 0 ? await saveUpload(logo, "payment-logos", { imagesOnly: true }) : null;
  await db.update(schema.paymentAccounts).set({ ...v, ...(l ? { logoKey: l.storageKey, logoMime: l.mimeType } : {}) }).where(eq(schema.paymentAccounts.id, id));
  if (l && cur.logoKey) await deleteStored(cur.logoKey);
  await audit(admin.id, "payment_account.updated", "payment_account", String(id), { provider: v.provider });
  return ok({ id });
});
