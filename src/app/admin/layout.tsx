import { pageUser } from "@/lib/session-guard";
import { DashShell } from "@/components/dash/shell";
import { getT } from "@/i18n/server";

const NAV = [["/admin", "overview"], ["/admin/users", "users"], ["/admin/verifications", "verifications"], ["/admin/jobs", "jobs"], ["/admin/contracts", "contracts"], ["/admin/payments", "payments"], ["/admin/payouts", "payouts"], ["/admin/agencies", "agencies"], ["/admin/disputes", "disputes"],
  ["/admin/reviews", "reviews"], ["/admin/support", "support"], ["/admin/categories", "categories"], ["/admin/fees", "fees"], ["/admin/reports", "reports"],
  ["/admin/audit", "audit"], ["/admin/system", "system"], ["/dashboard/notifications", "notifications"], ["/dashboard/security", "security"]] as const;
export const metadata = { robots: { index: false, follow: false } };
/** Moderators see only the moderation tools; each page also checks the role itself. */
const MOD_NAV = [["/admin/moderation", "moderation"], ["/admin/jobs", "jobs"], ["/admin/reviews", "reviews"], ["/dashboard", "myDashboard"], ["/dashboard/security", "security"]] as const;
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [user, t] = await Promise.all([pageUser(["admin", "moderator"]), getT()]);
  const isAdmin = user.roles.includes("admin");
  const nav = isAdmin ? [...NAV.slice(0, 1), ["/admin/moderation", "moderation"] as const, ...NAV.slice(1)] : MOD_NAV;
  return <DashShell user={user} nav={nav.map(([href, k]) => ({ href, label: t(`admin.nav.${k}`) }))} area={t(isAdmin ? "dashNav.administrator" : "dashNav.moderator")}>{children}</DashShell>;
}
