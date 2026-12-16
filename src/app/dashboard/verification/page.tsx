import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";
import { smsProvider } from "@/lib/verification";
import { Alert } from "@/components/ui";
import { PhoneVerify, IdUpload } from "@/components/dash/verification-forms";
export const dynamic = "force-dynamic";
export async function generateMetadata() { return { title: (await getT())("verify.title"), robots: { index: false } }; }

/** Phone and ID checks. Both add a badge on the member's profile and proposals. */
export default async function VerificationPage() {
  const [user, t, locale] = await Promise.all([pageUser(), getT(), getLocale()]);
  const [u] = await db.select({ phone: schema.users.phone, phoneVerifiedAt: schema.users.phoneVerifiedAt, phoneVerifiedNumber: schema.users.phoneVerifiedNumber,
    idVerifiedAt: schema.users.idVerifiedAt, fullName: schema.users.fullName }).from(schema.users).where(eq(schema.users.id, user.id));
  const [idv] = await db.select({ status: schema.idVerifications.status, rejectReason: schema.idVerifications.rejectReason, createdAt: schema.idVerifications.createdAt })
    .from(schema.idVerifications).where(eq(schema.idVerifications.userId, user.id)).orderBy(desc(schema.idVerifications.createdAt)).limit(1);
  const Done = ({ text }: { text: string }) => <p className="flex items-center gap-2 rounded-lg bg-brand-light p-3 text-sm font-medium text-navy">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>{text}</p>;
  return (<div className="max-w-3xl space-y-6">
    <div><h1 className="text-2xl">{t("verify.title")}</h1><p className="mt-1 text-sm text-slate-700">{t("verify.intro")} <Link href="/trust" className="text-brand underline underline-offset-2">{t("verify.learnMore")}</Link></p></div>

    <section className="card space-y-4 p-6" aria-labelledby="ph-h">
      <h2 id="ph-h" className="text-lg">{t("verify.phoneTitle")}</h2>
      <p className="text-sm text-slate-700">{t("verify.phoneIntro")}</p>
      {u?.phoneVerifiedAt
        ? <Done text={t("verify.phoneDone", { phone: u.phoneVerifiedNumber ?? u.phone ?? "", date: formatDate(u.phoneVerifiedAt, locale) })} />
        : <PhoneVerify phone={u?.phone ?? null} enabled={!!smsProvider()} />}
    </section>

    <section className="card space-y-4 p-6" aria-labelledby="id-h">
      <h2 id="id-h" className="text-lg">{t("verify.idTitle")}</h2>
      <p className="text-sm text-slate-700">{t("verify.idIntro")}</p>
      {u?.idVerifiedAt ? <Done text={t("verify.idDone", { date: formatDate(u.idVerifiedAt, locale) })} />
        : idv?.status === "pending" ? <Alert kind="info">{t("verify.idPending", { date: formatDate(idv.createdAt, locale) })}</Alert>
        : <>{idv?.status === "rejected" && <Alert kind="warning">{t("verify.idRejected", { reason: idv.rejectReason ?? "" })}</Alert>}<IdUpload fullName={u?.fullName ?? ""} /></>}
    </section>
  </div>);
}
