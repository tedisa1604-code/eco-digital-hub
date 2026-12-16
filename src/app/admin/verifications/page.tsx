import { asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Empty, StatusBadge } from "@/components/ui";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";
import { IdDecision } from "@/components/dash/verification-forms";

export const dynamic = "force-dynamic";
export async function generateMetadata() { return { title: (await getT())("verify.adminTitle"), robots: { index: false } }; }

/** ID checks: compare the name and the photo on the document with the selfie and the account. Pictures are deleted after the decision. */
export default async function AdminVerifications() {
  const [, t, locale] = await Promise.all([pageUser("admin"), getT(), getLocale()]);
  const v = schema.idVerifications, u = schema.users;
  const cols = { v: { id: v.id, status: v.status, docType: v.docType, nameOnDoc: v.nameOnDoc, backKey: v.backKey, createdAt: v.createdAt, reviewedAt: v.reviewedAt, rejectReason: v.rejectReason },
    user: { id: u.id, fullName: u.fullName, email: u.email, country: u.country, primaryRole: u.primaryRole } };
  const [pending, recent] = await Promise.all([
    db.select(cols).from(v).innerJoin(u, eq(u.id, v.userId)).where(eq(v.status, "pending")).orderBy(asc(v.createdAt)),
    db.select(cols).from(v).innerJoin(u, eq(u.id, v.userId)).where(inArray(v.status, ["approved", "rejected"])).orderBy(desc(v.reviewedAt)).limit(30),
  ]);
  return (<div className="space-y-6">
    <div><h1 className="text-2xl">{t("verify.adminTitle")}</h1><p className="mt-1 max-w-3xl text-sm text-slate-700">{t("verify.adminIntro")}</p></div>
    <section aria-labelledby="pq-h" className="space-y-4">
      <h2 id="pq-h" className="text-lg">{t("verify.adminPending", { n: pending.length })}</h2>
      {pending.length === 0 ? <Empty title={t("verify.adminNone")} /> : pending.map(({ v: x, user }) => (
        <article key={x.id} className="card space-y-4 p-5">
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <div><p className="font-semibold text-navy">{user.fullName} <span className="font-normal text-slate-600">· {user.email} · {t(`labels.role.${user.primaryRole}`)}{user.country ? ` · ${user.country}` : ""}</span></p>
              <p>{t(`verify.doc_${x.docType}`)} · {t("verify.nameOnDoc")}: <strong className={x.nameOnDoc.trim().toLowerCase() === user.fullName.trim().toLowerCase() ? "text-brand-dark" : "text-red-700"}>{x.nameOnDoc}</strong></p></div>
            <p className="text-slate-600">{formatDate(x.createdAt, locale)}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {(["front", "back", "selfie"] as const).filter((w) => w !== "back" || x.backKey).map((w) => (
              <figure key={w} className="space-y-1"><figcaption className="text-xs font-semibold text-slate-700">{t(`verify.${w}`)}</figcaption>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <a href={`/api/admin/id-verifications/${x.id}/file/${w}`} target="_blank" rel="noopener noreferrer"><img src={`/api/admin/id-verifications/${x.id}/file/${w}`} alt={t(`verify.${w}`)} className="h-48 w-full rounded-lg border border-slate-200 bg-slate-50 object-contain" /></a></figure>))}
          </div>
          <IdDecision id={x.id} />
        </article>))}
    </section>
    <section aria-labelledby="rd-h"><h2 id="rd-h" className="mb-3 text-lg">{t("verify.adminRecent")}</h2>
      {recent.length === 0 ? <p className="text-sm text-slate-600">{t("verify.adminNoneRecent")}</p> : <ul className="card divide-y divide-slate-100">{recent.map(({ v: x, user }) => (
        <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"><span><strong className="text-navy">{user.fullName}</strong> · {t(`verify.doc_${x.docType}`)}{x.rejectReason ? ` · ${x.rejectReason}` : ""}</span>
          <span className="flex items-center gap-2"><StatusBadge status={x.status === "approved" ? "accepted" : "rejected"} label={t(x.status === "approved" ? "verify.statusApproved" : "verify.statusRejected")} />{x.reviewedAt && <span className="text-slate-600">{formatDate(x.reviewedAt, locale)}</span>}</span></li>))}</ul>}
    </section>
  </div>);
}
