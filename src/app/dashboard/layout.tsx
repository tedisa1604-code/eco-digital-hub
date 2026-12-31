import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { appTabs, unreadCounts } from "@/lib/app-tabs";
import { AppTabs } from "@/components/dash/app-tabs";
import { DashShell } from "@/components/dash/shell";
import { TopNav, type MenuGroup } from "@/components/dash/top-nav";
import { VerifyBanner } from "@/components/dash/verify-banner";
import { BetaNotice } from "@/components/beta-notice";
import { getT } from "@/i18n/server";

export const metadata = { robots: { index: false, follow: false } };
export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const [user, t] = await Promise.all([pageUser(), getT()]);
  if (user.primaryRole === "admin") return <DashShell user={user} area={t("dashNav.administrator")} nav={[{ href: "/admin", label: t("dashNav.adminOverview") },
    { href: "/dashboard/notifications", label: t("dashNav.notifications") }, { href: "/dashboard/security", label: t("dashNav.security") }]}>{children}</DashShell>;

  const isClient = user.primaryRole === "client";
  const [unread, [profile]] = await Promise.all([unreadCounts(user.id),
    db.select({ availability: schema.freelancerProfiles.availability }).from(schema.freelancerProfiles).where(eq(schema.freelancerProfiles.userId, user.id))]);
  const { notes, msgs } = unread;
  const groups: MenuGroup[] = isClient ? [
    { label: t("dashNav.hireTalent"), items: [
      { href: "/dashboard/client/jobs/new", label: t("dashNav.postJob"), hint: t("dashNav.postJobHint") },
      { href: "/dashboard/client/jobs", label: t("dashNav.yourJobs"), hint: t("dashNav.yourJobsHint") },
      { href: "/freelancers", label: t("dashNav.searchTalent"), hint: t("dashNav.searchTalentHint") },
      { href: "/services", label: t("services.title"), hint: t("services.menuHint") },
      { href: "/dashboard/client/shortlist", label: t("dashNav.savedTalent") },
    ] },
    { label: t("dashNav.manageWork"), items: [
      { href: "/dashboard/contracts", label: t("dashNav.yourContracts"), hint: t("dashNav.yourContractsHint") },
      { href: "/dashboard/reviews", label: t("dashNav.reviews") },
      { href: "/dashboard/payments", label: t("dashNav.payments") },
    ] },
  ] : [
    { label: t("dashNav.findWork"), items: [
      { href: "/dashboard/freelancer", label: t("dashNav.findWorkItem"), hint: t("dashNav.findWorkHint") },
      { href: "/dashboard/freelancer/saved", label: t("dashNav.savedJobs") },
      { href: "/dashboard/freelancer/proposals", label: t("dashNav.proposals") },
      { href: `/freelancers/${user.id}`, label: t("dashNav.yourProfile"), hint: t("dashNav.yourProfileHint") },
      { href: "/dashboard/freelancer/portfolio", label: t("dashNav.portfolio") },
      { href: "/dashboard/freelancer/services", label: t("services.yours"), hint: t("services.yoursHint") },
    ] },
    { label: t("dashNav.deliverWork"), items: [
      { href: "/dashboard/contracts", label: t("dashNav.activeContracts") },
      { href: "/dashboard/contracts?tab=completed", label: t("dashNav.contractHistory") },
      { href: "/dashboard/reviews", label: t("dashNav.reviews") },
      { href: "/dashboard/payments", label: t("dashNav.payments") },
      { href: "/dashboard/payouts", label: t("dashNav.payouts") },
      { href: "/dashboard/agency", label: t("dashNav.agency") },
    ] },
  ];
  const accountLinks = [
    { href: isClient ? "/dashboard/client/profile" : "/dashboard/freelancer/profile", label: isClient ? t("dashNav.accountSettings") : t("dashNav.profileSettings") },
    { href: "/dashboard/security", label: t("dashNav.security") },
    { href: "/dashboard/verification", label: t("dashNav.verification") },
    { href: "/dashboard/interviews", label: t("dashNav.interviews") },
    { href: "/dashboard/invite", label: t("dashNav.invite") },
    { href: "/dashboard/support", label: t("dashNav.support") },
  ];
  return (
    <div className="app-dark min-h-screen bg-canvas pb-16 lg:pb-0">
      <TopNav groups={groups} extra={[{ href: "/dashboard/messages", label: t("dashNav.messages") }, ...(user.roles.includes("admin") ? [{ href: "/admin", label: t("dashNav.adminOverview") }] : user.roles.includes("moderator") ? [{ href: "/admin/moderation", label: t("dashNav.moderation") }] : [])]} user={user} roleLabel={isClient ? t("dashNav.client") : t("dashNav.freelancer")}
        accountLinks={accountLinks} unreadMessages={msgs} unreadNotifications={notes} availability={isClient ? null : profile?.availability ?? null} homeHref={isClient ? "/dashboard/client" : "/dashboard/freelancer"} />
      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <div className="-mx-4 -mt-6 mb-6 sm:-mx-6 lg:-mt-8"><BetaNotice /></div>
        {!user.emailVerified && <VerifyBanner />}
        {children}
      </main>
      <AppTabs tabs={appTabs(user, t, unread)} />
    </div>
  );
}
