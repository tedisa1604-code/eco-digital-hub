import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok } from "@/lib/api";
import { getCurrentUser, setLocaleCookie } from "@/lib/auth";
import { LOCALES } from "@/i18n/config";

/** Sets the interface language: saved to the profile for logged-in users (synced across devices) and in a cookie for everyone. */
export const PATCH = handler(async (req) => {
  const { language } = await body(req, z.object({ language: z.enum(LOCALES) }));
  const user = await getCurrentUser();
  if (user) await db.update(schema.users).set({ preferredLanguage: language }).where(eq(schema.users.id, user.id));
  await setLocaleCookie(language);
  return ok({ language });
});
