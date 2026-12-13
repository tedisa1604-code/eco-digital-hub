import { pageUser } from "@/lib/session-guard";
import { DashShell, type NavItem } from "@/components/dash/shell";

const CLIENT: NavItem[] = [
  { href: "/dashboard/client", label: "Overview" }, { href: "/dashboard/client/jobs/new", label: "Post a Job" },
  { href: "/dashboard/client/jobs", label: "My Jobs" }, { href: "/freelancers", label: "Find Freelancers" },
  { href: "/dashboard/client/shortlist", label: "Shortlisted Freelancers" }, { href: "/dashboard/contracts", label: "Contracts" },
  { href: "/dashboard/messages", label: "Messages" }, { href: "/dashboard/notifications", label: "Notifications" },
  { href: "/dashboard/reviews", label: "Reviews" }, { href: "/dashboard/client/profile", label: "Account Settings" },
  { href: "/dashboard/security", label: "Account Security" }, { href: "/dashboard/support", label: "Help & Support" },
];
const FREELANCER: NavItem[] = [
  { href: "/dashboard/freelancer", label: "Overview" }, { href: "/jobs", label: "Find Work" },
  { href: "/dashboard/freelancer/proposals", label: "My Proposals" }, { href: "/dashboard/freelancer/saved", label: "Saved Jobs" },
  { href: "/dashboard/contracts", label: "Contracts & Projects" }, { href: "/dashboard/messages", label: "Messages" },
  { href: "/dashboard/notifications", label: "Notifications" }, { href: "/dashboard/reviews", label: "Reviews" },
  { href: "/dashboard/freelancer/portfolio", label: "Portfolio" }, { href: "/dashboard/freelancer/profile", label: "Profile Settings" },
  { href: "/dashboard/security", label: "Account Security" }, { href: "/dashboard/support", label: "Help & Support" },
];

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const user = await pageUser();
  const isClient = user.primaryRole === "client";
  return <DashShell user={user} nav={isClient ? CLIENT : FREELANCER} area={isClient ? "Client" : user.primaryRole === "admin" ? "Admin" : "Freelancer"}>{children}</DashShell>;
}
