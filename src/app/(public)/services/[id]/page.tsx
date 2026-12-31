import Link from "next/link";
import { notFound } from "next/navigation";
import { getService } from "@/lib/services";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/validators";
import { feeQuote } from "@/lib/payments/fees";
import { plainText } from "@/lib/plain-text";
import { Alert, Avatar } from "@/components/ui";
import { ShareButtons } from "@/components/market/share";
import { ReportButton } from "@/components/safety/report";
import { MessageButton } from "@/components/dash/contract-actions";
import { AdminServiceToggle, OrderForm } from "@/components/market/service-actions";
import { daysText } from "@/components/market/service-card";
import { catName } from "@/i18n/categories";
import { getLocale, getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P) {
  const s = await getService((await params).id, null).catch(() => null);
  return s ? { title: s.title, description: plainText(s.description).slice(0, 160), openGraph: { title: s.title, description: plainText(s.description).slice(0, 160) } } : { robots: { index: false } };
}

export default async function ServicePage({ params }: P) {
  const [viewer, t, locale] = await Promise.all([getCurrentUser(), getT(), getLocale()]);
  const s = await getService((await params).id, viewer);
  if (!s) notFound();
  const fee = await feeQuote(Number(s.price));
  const own = viewer?.id === s.freelancerId, isClient = !!viewer?.roles.includes("client") && !own;
  const base = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  return (
    <div className="container-page py-10">
      <nav aria-label={t("common.breadcrumb")} className="text-sm"><Link href="/services" className="text-brand underline underline-offset-2">{t("services.title")}</Link> / <Link href={`/services?category=${s.categoryId}`} className="text-brand underline underline-offset-2">{catName(s.category, locale)}</Link></nav>
      {!s.open && <div className="mt-4"><Alert kind="warning">{t(s.removed ? "services.removedNote" : "services.pausedNote")}</Alert></div>}
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
        <article className="card h-fit p-6">
          <h1 className="text-2xl leading-snug">{s.title}</h1>
          <div className="mt-4 flex items-center gap-3"><Avatar name={s.freelancer} url={s.avatarUrl} size={48} />
            <div><Link href={`/freelancers/${s.freelancerId}`} className="font-semibold text-navy">{s.freelancer}</Link>{s.verified && <span className="badge ms-2 bg-brand-light text-brand-dark">{t("talent.verified")}</span>}
              <p className="text-sm">{[s.country, s.rating && `★ ${s.rating}`, s.orders > 0 && t("services.ordersDone", { n: s.orders })].filter(Boolean).join(" · ")}</p></div></div>
          <h2 className="mt-6 text-lg">{t("services.whatYouGet")}</h2>
          <p className="mt-2 whitespace-pre-line text-sm">{plainText(s.description)}</p>
          <div className="mt-6"><ShareButtons base={base} path={`/services/${s.id}`} text={s.title} /></div>
          {viewer && !own && <div className="mt-3"><ReportButton targetType="user" targetId={s.freelancerId} /></div>}
          {viewer?.roles.includes("admin") && <div className="mt-4"><AdminServiceToggle id={s.id} removed={s.removed} /></div>}
        </article>
        <aside className="card h-fit space-y-4 p-6">
          <p className="text-3xl font-semibold text-navy">{formatMoney(s.price, s.currency)}</p>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4"><dt>{t("services.delivery")}</dt><dd className="font-semibold text-navy">{daysText(s.deliveryDays, t)}</dd></div>
            <div className="flex justify-between gap-4"><dt>{t("services.revisionsLabel")}</dt><dd className="font-semibold text-navy">{s.revisions}</dd></div>
            <div className="flex justify-between gap-4 border-t border-slate-200 pt-2"><dt>{t("services.totalWithFee", { pct: fee.clientPct })}</dt><dd className="font-semibold text-navy">{formatMoney(fee.total, s.currency)}</dd></div>
          </dl>
          {s.open && (own ? <Link href="/dashboard/freelancer/services" className="btn-secondary w-full no-underline">{t("services.manage")}</Link>
            : isClient ? <><OrderForm id={s.id} price={Number(s.price)} currency={s.currency} /><MessageButton freelancerId={s.freelancerId} label={t("talent.message", { name: s.freelancer.split(" ")[0] })} /></>
            : !viewer ? <><Link href="/register?role=client" className="btn-primary w-full no-underline">{t("services.signupToOrder")}</Link>
                <p className="text-center text-sm">{t("auth.haveAccount")} <Link href={`/login?next=/services/${s.id}`} className="font-semibold text-brand">{t("auth.logInLink")}</Link></p></>
            : <p className="text-sm">{t("services.clientsOnly")}</p>)}
          <p className="text-xs text-slate-600">{t("services.howItWorks")}</p>
        </aside>
      </div>
    </div>
  );
}
