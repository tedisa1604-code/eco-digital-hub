import { z } from "zod";
import { HttpError } from "@/lib/api";

const schema = z.object({
  provider: z.string().trim().min(2).max(80),
  kind: z.enum(["bank", "wallet"]),
  accountName: z.string().trim().min(2).max(160),
  accountNumber: z.string().trim().regex(/^[0-9A-Za-z+\- ]{4,60}$/),
  currency: z.enum(["ETB", "USD"]),
  instructions: z.string().trim().max(1000).optional().transform((s) => s || null),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});
export function accountFields(form: FormData) {
  const r = schema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!r.success) throw r.error;
  if (!r.data) throw new HttpError(422, "Validation failed");
  return r.data;
}
