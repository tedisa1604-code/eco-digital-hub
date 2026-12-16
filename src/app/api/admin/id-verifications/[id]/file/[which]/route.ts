import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, requireUser, HttpError } from "@/lib/api";
import { readStored, fileResponse } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string; which: string }> };
/** An ID picture, for an administrator deciding the check. Never cached; gone once the check is decided. */
export const GET = handler<Ctx>(async (_req, { params }) => {
  await requireUser({ roles: ["admin"] });
  const { id, which } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["front", "back", "selfie"].includes(which)) throw new HttpError(404, "Not found");
  const [v] = await db.select().from(schema.idVerifications).where(eq(schema.idVerifications.id, id));
  const key = v?.[`${which}Key` as "frontKey"], mime = v?.[`${which}Mime` as "frontMime"];
  if (!v || !key || !mime) throw new HttpError(404, "Not found");
  const res = fileResponse(await readStored(key), mime, `${which}`, true);
  res.headers.set("Cache-Control", "no-store, private");
  return res;
});
