import { handler, ok, requireUser, HttpError } from "@/lib/api";
import { db, schema } from "@/db";
import { saveUpload } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { accountFields } from "./fields";

/** Admin adds a receiving account (multipart: provider, kind, accountName, accountNumber, currency, instructions?, sortOrder?, logo?). */
export const POST = handler(async (req) => {
  const admin = await requireUser({ roles: ["admin"] });
  const form = await req.formData().catch(() => { throw new HttpError(400, "Invalid JSON body"); });
  const v = accountFields(form);
  const logo = form.get("logo");
  const l = logo instanceof File && logo.size > 0 ? await saveUpload(logo, "payment-logos", { imagesOnly: true }) : null;
  const [a] = await db.insert(schema.paymentAccounts).values({ ...v, logoKey: l?.storageKey ?? null, logoMime: l?.mimeType ?? null }).returning();
  await audit(admin.id, "payment_account.created", "payment_account", String(a.id), { provider: a.provider });
  return ok({ id: a.id }, 201);
});
