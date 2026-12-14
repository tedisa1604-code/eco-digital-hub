import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { loadConversation } from "@/lib/messaging";
import { Avatar } from "@/components/ui";
import { Thread } from "@/components/dash/thread";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export default async function Conversation({ params }: { params: Promise<{ id: string }> }) {
  const [user, t] = await Promise.all([pageUser(), getT()]);
  const c = await loadConversation((await params).id, user.id).catch(() => null);
  if (!c) notFound();
  const otherId = c.clientId === user.id ? c.freelancerId : c.clientId;
  const [other] = await db.select({ id: schema.users.id, name: schema.users.fullName, avatar: schema.users.avatarUrl }).from(schema.users).where(eq(schema.users.id, otherId));
  const [job] = c.jobId ? await db.select({ id: schema.jobs.id, title: schema.jobs.title }).from(schema.jobs).where(eq(schema.jobs.id, c.jobId)) : [];
  return (<div className="max-w-4xl space-y-4">
    <nav aria-label={t("common.breadcrumb")} className="text-sm"><Link href="/dashboard/messages" className="text-brand">{t("messages.title")}</Link> / {other.name}</nav>
    <div className="flex items-center gap-3"><Avatar name={other.name} url={other.avatar} size={44} />
      <div><h1 className="text-xl">{c.freelancerId === other.id ? <Link href={`/freelancers/${other.id}`} className="text-navy">{other.name}</Link> : other.name}</h1>
        {job && <p className="text-sm">{t("messages.about")} <Link href={`/jobs/${job.id}`} className="text-brand">{job.title}</Link></p>}</div></div>
    <Thread conversationId={c.id} me={user.id} otherName={other.name} />
  </div>);
}
