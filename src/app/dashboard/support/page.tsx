import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getT } from "@/i18n/server";
import { StatusBadge, timeAgo } from "@/components/ui";
import { SupportForm } from "@/components/dash/support-form";
export const dynamic = "force-dynamic";
export default async function Support() {
  const [user, t] = await Promise.all([pageUser(), getT()]);
  const tickets = await db.select().from(schema.supportTickets).where(eq(schema.supportTickets.userId, user.id)).orderBy(desc(schema.supportTickets.createdAt));
  return (<div className="max-w-3xl space-y-6">
    <h1 className="text-2xl">{t("support.title")}</h1>
    <section className="card space-y-2 p-6 text-sm"><h2 className="text-lg">{t("support.quickAnswers")}</h2>
      <p><strong className="text-navy">{t("support.q1Title")}</strong> {t("support.q1Body")}</p>
      <p><strong className="text-navy">{t("support.q2Title")}</strong> {t("support.q2Body")}</p>
      <p><strong className="text-navy">{t("support.q3Title")}</strong> {t("support.q3Body")}</p></section>
    <SupportForm />
    {tickets.length > 0 && <section aria-labelledby="t-h"><h2 id="t-h" className="mb-3 text-lg">{t("support.yourRequests")}</h2>
      <ul className="card divide-y divide-slate-100">{tickets.map((tk) => (
        <li key={tk.id} className="p-4 text-sm"><p className="flex justify-between gap-2"><span className="font-semibold text-navy">{tk.subject}</span><StatusBadge status={tk.status === "resolved" ? "accepted" : tk.status === "open" ? "submitted" : tk.status} label={t(`labels.ticketStatus.${tk.status}`)} /></p>
          <p className="text-xs text-slate-500">{timeAgo(tk.createdAt, t)}</p><p className="mt-1 whitespace-pre-line">{tk.body}</p>
          {tk.adminReply && <p className="mt-2 rounded bg-brand-light p-3"><strong className="text-navy">{t("support.supportReply")}</strong> {tk.adminReply}</p>}</li>))}</ul></section>}
  </div>);
}
