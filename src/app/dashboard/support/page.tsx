import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { CONTRACT_LABELS } from "@/lib/validators";
import { StatusBadge, timeAgo } from "@/components/ui";
import { SupportForm } from "@/components/dash/support-form";
export const dynamic = "force-dynamic";
export default async function Support() {
  const user = await pageUser();
  const tickets = await db.select().from(schema.supportTickets).where(eq(schema.supportTickets.userId, user.id)).orderBy(desc(schema.supportTickets.createdAt));
  return (<div className="max-w-3xl space-y-6">
    <h1 className="text-2xl">Help and support</h1>
    <section className="card space-y-2 p-6 text-sm"><h2 className="text-lg">Quick answers</h2>
      <p><strong className="text-navy">Problem with a contract?</strong> Message the other party first. If you can’t agree, open a dispute from the contract page.</p>
      <p><strong className="text-navy">Didn’t get the verification email?</strong> Use “Resend link” on your dashboard and check your spam folder.</p>
      <p><strong className="text-navy">Payments</strong> aren’t processed on the platform yet. Agree how you’ll pay or be paid before starting.</p></section>
    <SupportForm />
    {tickets.length > 0 && <section aria-labelledby="t-h"><h2 id="t-h" className="mb-3 text-lg">Your requests</h2>
      <ul className="card divide-y divide-slate-100">{tickets.map((t) => (
        <li key={t.id} className="p-4 text-sm"><p className="flex justify-between gap-2"><span className="font-semibold text-navy">{t.subject}</span><StatusBadge status={t.status === "resolved" ? "accepted" : t.status === "open" ? "submitted" : t.status} label={CONTRACT_LABELS.ticket[t.status]} /></p>
          <p className="text-xs text-slate-500">{timeAgo(t.createdAt)}</p><p className="mt-1 whitespace-pre-line">{t.body}</p>
          {t.adminReply && <p className="mt-2 rounded bg-brand-light p-3"><strong className="text-navy">Support:</strong> {t.adminReply}</p>}</li>))}</ul></section>}
  </div>);
}
