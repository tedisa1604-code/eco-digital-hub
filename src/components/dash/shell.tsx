import Link from "next/link";
import { count, and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { SessionUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { Avatar } from "@/components/ui";
import { LogoutButton } from "@/components/logout-button";
import { SideNav } from "./side-nav";
import { VerifyBanner } from "./verify-banner";
import { unreadTotal } from "@/lib/messaging";
import { getT } from "@/i18n/server";
import { LanguageSelect } from "@/components/language-select";

export type NavItem = { href: string; label: string; badge?: number };

export async function DashShell({ user, nav, children, area }: { user: SessionUser; nav: NavItem[]; children: React.ReactNode; area: string }) {
  const [{ unread }] = await db.select({ unread: count() }).from(schema.notifications)
    .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)));
  const [msgs, t] = await Promise.all([unreadTotal(user.id), getT()]);
  const items = nav.map((n) => (n.href.endsWith("/notifications") ? { ...n, badge: unread } : n.href === "/dashboard/messages" ? { ...n, badge: msgs } : n));
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">{t("common.skipToContent")}</a>
      <SideNav items={items} header={<Link href="/" aria-label={t("nav.homeAria")}><Logo /></Link>} languageSelect={<LanguageSelect />}
        footer={<div className="flex items-center gap-3 border-t border-slate-200 p-4">
          <Avatar name={user.fullName} url={user.avatarUrl} size={36} />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-navy">{user.fullName}</p><p className="text-xs">{area}</p></div>
          <LogoutButton className="btn-secondary min-h-[36px] px-2 py-1 text-xs" />
        </div>} />
      <main id="main" className="min-w-0 p-4 sm:p-6 lg:p-8">
        {!user.emailVerified && <VerifyBanner />}
        {children}
      </main>
    </div>
  );
}
