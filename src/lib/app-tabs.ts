import "server-only";
import { and, count, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { TFn } from "@/i18n/core";
import type { AppTab } from "@/components/dash/app-tabs";
import type { SessionUser } from "./auth";
import { unreadTotal } from "./messaging";

/** Unread notifications and messages, shown as badges in the menus. */
export async function unreadCounts(userId: string) {
  const [[{ n: notes }], msgs] = await Promise.all([
    db.select({ n: count() }).from(schema.notifications).where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt))),
    unreadTotal(userId),
  ]);
  return { notes, msgs };
}

/** The five phone tabs for a freelancer or client. */
export function appTabs(user: Pick<SessionUser, "primaryRole">, t: TFn, { notes, msgs }: { notes: number; msgs: number }): AppTab[] {
  const first: AppTab[] = user.primaryRole === "client"
    ? [{ href: "/dashboard/client", label: t("nav.home"), icon: "home", match: ["/freelancers"] }, { href: "/dashboard/client/jobs", label: t("admin.reportJobs"), icon: "proposals" }]
    : [{ href: "/dashboard/freelancer", label: t("admin.reportJobs"), icon: "home", match: ["/jobs"] }, { href: "/dashboard/freelancer/proposals", label: t("feed.proposals"), icon: "proposals" }];
  return [...first,
    { href: "/dashboard/contracts", label: t("contracts.titleClient"), icon: "contracts" },
    { href: "/dashboard/messages", label: t("dashNav.messages"), icon: "messages", count: msgs },
    { href: "/dashboard/notifications", label: t("dashNav.notifications"), icon: "alerts", count: notes }];
}
