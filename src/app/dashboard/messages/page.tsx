import Link from "next/link";
import { pageUser } from "@/lib/session-guard";
import { listConversations } from "@/lib/messaging";
import { Avatar, Empty, timeAgo } from "@/components/ui";
import { flat, type SP } from "@/lib/params";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export default async function Messages({ searchParams }: { searchParams: SP }) {
  const [user, t] = await Promise.all([pageUser(), getT()]);
  const { q } = await flat(searchParams);
  const items = await listConversations(user.id, q?.slice(0, 100));
  return (<div className="max-w-3xl space-y-4">
    <h1 className="text-2xl">{t("messages.title")}</h1>
    <form role="search" className="flex gap-2"><label htmlFor="cq" className="sr-only">{t("messages.search")}</label>
      <input id="cq" name="q" defaultValue={q} className="input min-w-0" placeholder={t("messages.searchPlaceholder")} /><button className="btn-secondary">{t("common.search")}</button></form>
    {items.length ? <ul className="card divide-y divide-slate-100">{items.map((c) => (
      <li key={c.id}><Link href={`/dashboard/messages/${c.id}`} className="flex items-center gap-3 p-4 no-underline hover:bg-canvas">
        <Avatar name={c.otherName} url={c.otherAvatar} />
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-2"><span className={`truncate ${c.unread ? "font-bold" : "font-semibold"} text-navy`}>{c.otherName}</span><span className="shrink-0 text-xs text-slate-500">{timeAgo(c.lastMessageAt ?? c.createdAt, t)}</span></p>
          {c.jobTitle && <p className="truncate text-xs text-brand">{c.jobTitle}</p>}
          <p className="truncate text-sm">{c.lastMessageAt ? (c.lastBody || t("messages.attachment")) : <span className="text-slate-500">{t("messages.noMessagesYet")}</span>}</p>
        </div>
        {c.unread > 0 && <span className="badge bg-gold text-navy">{c.unread}<span className="sr-only"> {t("common.unread")}</span></span>}
      </Link></li>))}</ul>
      : <Empty title={q ? t("messages.noMatch") : t("messages.empty")}>{user.primaryRole === "client" ? t("messages.emptyClient") : t("messages.emptyFreelancer")}</Empty>}
  </div>);
}
