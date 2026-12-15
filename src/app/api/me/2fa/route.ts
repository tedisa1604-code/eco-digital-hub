import { z } from "zod";
import QRCode from "qrcode";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, limit, HttpError } from "@/lib/api";
import { verifyPassword } from "@/lib/auth";
import { audit, notify } from "@/lib/audit";
import { newSecret, otpauthUri, recoveryCodes, seal, unseal, verifyTotp } from "@/lib/totp";

const u = schema.users;
const state = async (id: string) => (await db.select({ email: u.email, secret: u.totpSecret, pending: u.totpPendingSecret, on: u.totpEnabledAt, recovery: u.totpRecovery, hash: u.passwordHash }).from(u).where(eq(u.id, id)))[0];

export const GET = handler(async () => {
  const me = await requireUser();
  const s = await state(me.id);
  return ok({ enabled: !!s.on, since: s.on, recoveryLeft: s.recovery?.length ?? 0 });
});

const Act = z.discriminatedUnion("action", [
  z.object({ action: z.literal("setup") }),
  z.object({ action: z.literal("enable"), code: z.string().trim().min(6).max(8) }),
  z.object({ action: z.literal("disable"), password: z.string().min(1).max(200), code: z.string().trim().min(6).max(12) }),
  z.object({ action: z.literal("regenerate"), code: z.string().trim().min(6).max(8) }),
]);

/** Turn two-factor sign-in on (setup → scan → confirm with a code), off (password + code), or get new recovery codes. */
export const POST = handler(async (req) => {
  const me = await requireUser();
  await limit(`2fa-settings:${me.id}`, 20, 3600);
  const a = await body(req, Act);
  const s = await state(me.id);
  if (a.action === "setup") {
    if (s.on) throw new HttpError(409, "Two-factor sign-in is already on");
    const secret = newSecret();
    await db.update(u).set({ totpPendingSecret: seal(secret) }).where(eq(u.id, me.id));
    const uri = otpauthUri(secret, s.email);
    const qr = await QRCode.toDataURL(uri, { margin: 1, width: 220, color: { dark: "#102A43", light: "#FFFFFF" } });
    return ok({ secret: secret.match(/.{1,4}/g)!.join(" "), qr, uri });
  }
  if (a.action === "enable") {
    if (s.on) throw new HttpError(409, "Two-factor sign-in is already on");
    if (!s.pending) throw new HttpError(409, "Start the setup again");
    const secret = unseal(s.pending);
    if (verifyTotp(secret, a.code) === null) throw new HttpError(422, "That code isn't right. Make sure your phone's time is set automatically and try again.");
    const rc = recoveryCodes();
    await db.update(u).set({ totpSecret: seal(secret), totpPendingSecret: null, totpEnabledAt: new Date(), totpRecovery: rc.hashes }).where(eq(u.id, me.id));
    await audit(me.id, "auth.2fa_enabled", "user", me.id);
    await notify(me.id, "security.2fa_on", { title: ["notif.twoFactorOnTitle"], body: ["notif.twoFactorOnBody"] }, "/dashboard/security");
    return ok({ enabled: true, recoveryCodes: rc.codes });
  }
  if (!s.on || !s.secret) throw new HttpError(409, "Two-factor sign-in is off");
  if (a.action === "regenerate") {
    if (verifyTotp(unseal(s.secret), a.code) === null) throw new HttpError(422, "That code isn't right");
    const rc = recoveryCodes();
    await db.update(u).set({ totpRecovery: rc.hashes }).where(eq(u.id, me.id));
    await audit(me.id, "auth.2fa_recovery_regenerated", "user", me.id);
    return ok({ recoveryCodes: rc.codes });
  }
  // disable: needs the password and a current code (or recovery code is not accepted here, on purpose)
  if (!(await verifyPassword(a.password, s.hash))) throw new HttpError(422, "Your password isn't right");
  if (verifyTotp(unseal(s.secret), a.code) === null) throw new HttpError(422, "That code isn't right");
  await db.update(u).set({ totpSecret: null, totpPendingSecret: null, totpEnabledAt: null, totpRecovery: null }).where(eq(u.id, me.id));
  await audit(me.id, "auth.2fa_disabled", "user", me.id);
  await notify(me.id, "security.2fa_off", { title: ["notif.twoFactorOffTitle"], body: ["notif.twoFactorOffBody"] }, "/dashboard/security");
  return ok({ enabled: false });
});
