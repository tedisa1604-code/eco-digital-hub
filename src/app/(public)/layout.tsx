import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { MemberSkin } from "@/components/app/member-skin";
import { AppTabs } from "@/components/dash/app-tabs";
import { getCurrentUser } from "@/lib/auth";
import { appTabs, unreadCounts } from "@/lib/app-tabs";
import { getT } from "@/i18n/server";
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const page = <><Header /><main id="main">{children}</main><Footer /></>;
  if (!user || user.primaryRole === "admin") return page;
  const [t, unread] = await Promise.all([getT(), unreadCounts(user.id)]);
  return <MemberSkin>{page}<AppTabs tabs={appTabs(user, t, unread)} /></MemberSkin>;
}
