import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { and, count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { clientIp } from "@/lib/auth";
import { notify } from "@/lib/audit";

/** "Chrome on Android" — enough to recognise a device without storing a full fingerprint. */
export function deviceLabel(ua: string) {
  const b = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iOS/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "an unknown system";
  return `${b} on ${os}`;
}

/**
 * Remember the browser an account signs in from. A sign-in from a browser this account hasn't used before
 * (when it already has others) sends an alert by notification and email, so a stolen password is noticed.
 */
export async function noteSignIn(userId: string) {
  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  const label = deviceLabel(ua);
  const fingerprint = createHash("sha256").update(`${userId}|${label}|${ua.replace(/[\d.]+/g, "")}`).digest("hex");
  const [{ n }] = await db.select({ n: count() }).from(schema.knownDevices).where(eq(schema.knownDevices.userId, userId));
  const fresh = await db.insert(schema.knownDevices).values({ userId, fingerprint, label }).onConflictDoNothing().returning({ f: schema.knownDevices.fingerprint });
  if (!fresh.length) {
    await db.update(schema.knownDevices).set({ lastSeenAt: new Date() }).where(and(eq(schema.knownDevices.userId, userId), eq(schema.knownDevices.fingerprint, fingerprint)));
    return false;
  }
  if (n === 0) return false; // first device ever: nothing to compare with
  const ip = await clientIp();
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Addis_Ababa" }).format(new Date());
  await notify(userId, "security.new_device", { title: ["notif.newDeviceTitle"], body: ["notif.newDeviceBody", { device: label, ip, when }] }, "/dashboard/security");
  return true;
}
