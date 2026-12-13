import Link from "next/link";
import { pageUser } from "@/lib/session-guard";
import { listConversations } from "@/lib/messaging";
import { Avatar, Empty, timeAgo } from "@/components/ui";
import { flat, type SP } from "@/lib/params";

export const dynamic = "force-dynamic";
export default async function Messages({ searchParams }: { searchParams: SP }) {
  const user = await pageUser();
  const { q } = await flat(searchParams);
  const items = await listConversations(user.id, q?.slice(0, 100));
  return (<div className="max-w-3xl space-y-4">
    <h1 className="text-2xl">Messages</h1>
    <form role="search" className="flex gap-2"><label htmlFor="cq" className="sr-only">Search conversations</label>
      <input id="cq" name="q" defaultValue={q} className="input" placeholder="Search by name, job or message" /><button className="btn-secondary">Search</button></form>
    {items.length ? <ul className="card divide-y divide-slate-100">{items.map((c) => (
      <li key={c.id}><Link href={`/dashboard/messages/${c.id}`} className="flex items-center gap-3 p-4 no-underline hover:bg-canvas">
        <Avatar name={c.otherName} url={c.otherAvatar} />
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-2"><span className={`truncate ${c.unread ? "font-bold" : "font-semibold"} text-navy`}>{c.otherName}</span><span className="shrink-0 text-xs text-slate-500">{timeAgo(c.lastMessageAt ?? c.createdAt)}</span></p>
          {c.jobTitle && <p className="truncate text-xs text-brand">{c.jobTitle}</p>}
          <p className="truncate text-sm">{c.lastMessageAt ? (c.lastBody || "📎 Attachment") : <span className="text-slate-500">No messages yet</span>}</p>
        </div>
        {c.unread > 0 && <span className="badge bg-gold text-navy">{c.unread}<span className="sr-only"> unread</span></span>}
      </Link></li>))}</ul>
      : <Empty title={q ? "No conversations match" : "No conversations yet"}>{user.primaryRole === "client" ? "Message a freelancer from a proposal or their profile." : "Clients will contact you here about your proposals and contracts."}</Empty>}
  </div>);
}
