import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { timeAgo } from "@/components/ui";
import { ChangePasswordForm, SignOutEverywhere } from "@/components/dash/profile-forms";
export const dynamic = "force-dynamic";
export default async function Security() {
  const user = await pageUser();
  const sessions = await db.select().from(schema.sessions).where(eq(schema.sessions.userId, user.id)).orderBy(desc(schema.sessions.createdAt));
  return (<div className="max-w-3xl space-y-6">
    <h1 className="text-2xl">Account security</h1>
    <section className="card p-6" aria-labelledby="pw-h"><h2 id="pw-h" className="mb-4 text-lg">Change password</h2><ChangePasswordForm /></section>
    <section className="card p-6" aria-labelledby="ss-h"><h2 id="ss-h" className="mb-4 text-lg">Signed-in devices</h2>
      <ul className="mb-4 divide-y divide-slate-100 text-sm">{sessions.map((s) => <li key={s.id} className="py-2"><p className="text-navy">{s.userAgent?.slice(0, 90) ?? "Unknown device"}</p><p className="text-xs text-slate-500">IP {s.ip} · signed in {timeAgo(s.createdAt)}</p></li>)}</ul>
      <SignOutEverywhere /></section>
  </div>);
}
