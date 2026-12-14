import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getT } from "@/i18n/server";

import { Empty, StatusBadge, timeAgo } from "@/components/ui";
import { TicketReply, ContactStatus } from "@/components/admin/actions";
export const dynamic = "force-dynamic";
export default async function AdminSupport() {
  const [, t] = await Promise.all([pageUser("admin"), getT()]);
  const tk = schema.supportTickets;
  const rows = await db.select({ t: tk, email: schema.users.email, name: schema.users.fullName }).from(tk).innerJoin(schema.users, eq(schema.users.id, tk.userId)).orderBy(desc(tk.createdAt)).limit(200);
  const contacts = await db.select().from(schema.contactMessages).orderBy(desc(schema.contactMessages.createdAt)).limit(200);
  return (<div className="max-w-4xl space-y-4"><h1 className="text-2xl">{t("admin.supportTitle")}</h1>
    <h2 className="pt-2 text-lg">{t("admin.contactMessages")}</h2>
    {contacts.length ? <ul className="space-y-3">{contacts.map((x) => (
      <li key={x.id} className="card space-y-2 p-5 text-sm">
        <p className="flex flex-wrap justify-between gap-2"><span className="font-semibold text-navy">{x.subject}</span><StatusBadge status={x.status === "resolved" ? "accepted" : x.status === "open" ? "submitted" : x.status} label={t(`labels.ticketStatus.${x.status}`)} /></p>
        <p className="text-xs text-slate-500">{x.name} · {x.email} · {t("admin.writtenIn", { language: x.language.toUpperCase() })} · {timeAgo(x.createdAt, t)}{x.userId && ` · ${t("admin.member")}`}</p>
        <p className="whitespace-pre-line">{x.body}</p>
        <ContactStatus id={x.id} status={x.status} email={x.email} subject={x.subject} />
      </li>))}</ul> : <Empty title={t("admin.noContact")} />}
    <h2 className="pt-4 text-lg">{t("admin.memberRequests")}</h2>
    {rows.length ? <ul className="space-y-3">{rows.map(({ t: x, email, name }) => (
      <li key={x.id} className="card space-y-2 p-5 text-sm">
        <p className="flex flex-wrap justify-between gap-2"><span className="font-semibold text-navy">{x.subject}</span><StatusBadge status={x.status === "resolved" ? "accepted" : x.status === "open" ? "submitted" : x.status} label={t(`labels.ticketStatus.${x.status}`)} /></p>
        <p className="text-xs text-slate-500">{name} · {email} · {timeAgo(x.createdAt, t)}</p>
        <p className="whitespace-pre-line">{x.body}</p>
        {x.adminReply && <p className="rounded bg-brand-light p-2"><strong>{t("admin.replySent")}</strong> {x.adminReply}</p>}
        <TicketReply id={x.id} status={x.status} />
      </li>))}</ul> : <Empty title={t("admin.noSupport")} />}
  </div>);
}
