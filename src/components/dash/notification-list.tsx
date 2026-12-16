"use client";
import Link from "next/link";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { api } from "@/lib/client";

export type Note = { id: string; title: string; body: string | null; link: string | null; readAt: string | null; ago: string };

/**
 * Unread and read notifications in two colour-coded groups. Unread: mint background, teal edge, "New" badge, bold.
 * Read: plain white and muted. The badge and headings carry the meaning too, so it never relies on colour alone.
 */
export function NotificationList({ items }: { items: Note[] }) {
  const { t } = useT();
  const [list, setList] = useState(items);
  const markRead = (ids: string[]) => {
    setList((l) => l.map((n) => (ids.includes(n.id) ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n)));
    api("/api/notifications", { body: { ids } }).catch(() => {});
  };
  const unread = list.filter((n) => !n.readAt), read = list.filter((n) => n.readAt);
  return (
    <div className="space-y-8">
      <section aria-labelledby="unread-h">
        <h2 id="unread-h" className="mb-3 flex items-center gap-2 text-lg">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-brand" />{t("notificationsPage.unreadHeading", { n: unread.length })}
        </h2>
        {unread.length ? (
          <ul className="space-y-2">{unread.map((n) => (
            <li key={n.id} className="rounded-xl border border-brand/30 border-s-4 border-s-brand bg-brand-light p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                    <span className="badge bg-brand text-white">{t("notificationsPage.newBadge")}</span>
                    {n.link ? <Link href={n.link} onClick={() => markRead([n.id])} className="text-navy underline underline-offset-2">{n.title}</Link> : n.title}
                  </p>
                  {n.body && <p className="mt-1 text-sm text-navy">{n.body}</p>}
                  <p className="mt-1 text-xs text-slate-600">{n.ago}</p>
                </div>
                <button type="button" onClick={() => markRead([n.id])} className="shrink-0 rounded-full border border-brand px-3 py-1 text-xs font-semibold text-brand-dark hover:bg-white">{t("notificationsPage.markRead")}</button>
              </div>
            </li>))}</ul>
        ) : <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm">{t("notificationsPage.allCaughtUp")}</p>}
      </section>
      {read.length > 0 && (
        <section aria-labelledby="read-h">
          <h2 id="read-h" className="mb-3 flex items-center gap-2 text-lg text-slate-600">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-slate-300" />{t("notificationsPage.readHeading")}
          </h2>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">{read.map((n) => (
            <li key={n.id} className="p-4">
              <p className="font-medium text-slate-700">{n.link ? <Link href={n.link} className="text-slate-700 underline underline-offset-2">{n.title}</Link> : n.title}</p>
              {n.body && <p className="mt-1 text-sm text-slate-600">{n.body}</p>}
              <p className="mt-1 text-xs text-slate-500">{n.ago}</p>
            </li>))}</ul>
        </section>
      )}
    </div>
  );
}
