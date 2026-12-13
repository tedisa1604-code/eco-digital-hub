import { pageUser } from "@/lib/session-guard";
import { DashShell, type NavItem } from "@/components/dash/shell";
const NAV: NavItem[] = [
  { href: "/admin", label: "Overview" }, { href: "/admin/users", label: "User Management" }, { href: "/admin/jobs", label: "Job Management" },
  { href: "/admin/contracts", label: "Contracts" }, { href: "/admin/disputes", label: "Disputes" },
  { href: "/admin/reviews", label: "Reported Reviews" }, { href: "/admin/support", label: "Support Requests" },
  { href: "/admin/categories", label: "Categories" }, { href: "/admin/fees", label: "Platform Fees" }, { href: "/admin/reports", label: "Reports & Exports" },
  { href: "/admin/audit", label: "Security & Audit Logs" }, { href: "/dashboard/notifications", label: "Notifications" }, { href: "/dashboard/security", label: "Account Security" },
];
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await pageUser("admin");
  return <DashShell user={user} nav={NAV} area="Administrator">{children}</DashShell>;
}
