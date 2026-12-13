import { and, count, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { unreadTotal } from "@/lib/messaging";
import { DashShell } from "@/components/dash/shell";
import { TopNav, type MenuGroup } from "@/components/dash/top-nav";
import { VerifyBanner } from "@/components/dash/verify-banner";

const ADMIN_NAV = [{ href: "/admin", label: "Admin overview" }, { href: "/dashboard/notifications", label: "Notifications" },
  { href: "/dashboard/security", label: "Account Security" }];

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const user = await pageUser();
  if (user.primaryRole === "admin") return <DashShell user={user} nav={ADMIN_NAV} area="Administrator">{children}</DashShell>;

  const isClient = user.primaryRole === "client";
  const [[{ n: notes }], msgs] = await Promise.all([
    db.select({ n: count() }).from(schema.notifications).where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt))),
    unreadTotal(user.id),
  ]);
  const groups: MenuGroup[] = isClient ? [
    { label: "Hire talent", items: [
      { href: "/dashboard/client/jobs/new", label: "Post a job", hint: "Get proposals from freelancers" },
      { href: "/dashboard/client/jobs", label: "Your job posts", hint: "Review proposals and hire" },
      { href: "/freelancers", label: "Search for talent", hint: "Browse freelancer profiles" },
      { href: "/dashboard/client/shortlist", label: "Talent you’ve saved" },
    ] },
    { label: "Manage work", items: [
      { href: "/dashboard/contracts", label: "Your contracts", hint: "Offers, active and finished work" },
      { href: "/dashboard/reviews", label: "Reviews" },
    ] },
  ] : [
    { label: "Find work", items: [
      { href: "/dashboard/freelancer", label: "Find work", hint: "Jobs that match your skills" },
      { href: "/dashboard/freelancer/saved", label: "Saved jobs" },
      { href: "/dashboard/freelancer/proposals", label: "Proposals and offers" },
      { href: `/freelancers/${user.id}`, label: "Your profile", hint: "See what clients see" },
      { href: "/dashboard/freelancer/portfolio", label: "Portfolio" },
    ] },
    { label: "Deliver work", items: [
      { href: "/dashboard/contracts", label: "Your active contracts" },
      { href: "/dashboard/contracts?tab=completed", label: "Contract history" },
      { href: "/dashboard/reviews", label: "Reviews" },
    ] },
  ];
  const accountLinks = [
    { href: isClient ? "/dashboard/client/profile" : "/dashboard/freelancer/profile", label: isClient ? "Account settings" : "Profile settings" },
    { href: "/dashboard/security", label: "Password and security" },
    { href: "/dashboard/support", label: "Help and support" },
  ];
  return (
    <div className="min-h-screen bg-canvas">
      <TopNav groups={groups} extra={[{ href: "/dashboard/messages", label: "Messages" }]} user={user} roleLabel={isClient ? "Client" : "Freelancer"}
        accountLinks={accountLinks} unreadMessages={msgs} unreadNotifications={notes} homeHref={isClient ? "/dashboard/client" : "/dashboard/freelancer"} />
      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {!user.emailVerified && <VerifyBanner />}
        {children}
      </main>
    </div>
  );
}
