import { pageUser } from "@/lib/session-guard";
import { DashShell } from "@/components/dash/shell";
import { getT } from "@/i18n/server";

const NAV = [["/admin", "overview"], ["/admin/users", "users"], ["/admin/jobs", "jobs"], ["/admin/contracts", "contracts"], ["/admin/payments", "payments"], ["/admin/disputes", "disputes"],
  ["/admin/reviews", "reviews"], ["/admin/support", "support"], ["/admin/categories", "categories"], ["/admin/fees", "fees"], ["/admin/reports", "reports"],
  ["/admin/audit", "audit"], ["/admin/system", "system"], ["/dashboard/notifications", "notifications"], ["/dashboard/security", "security"]] as const;
export const metadata = { robots: { index: false, follow: false } };
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [user, t] = await Promise.all([pageUser("admin"), getT()]);
  return <DashShell user={user} nav={NAV.map(([href, k]) => ({ href, label: t(`admin.nav.${k}`) }))} area={t("dashNav.administrator")}>{children}</DashShell>;
}
