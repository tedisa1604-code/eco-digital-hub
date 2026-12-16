import Link from "next/link";
import { desc, isNotNull, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Empty, timeAgo } from "@/components/ui";
import { ReviewModeration } from "@/components/admin/actions";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export default async function AdminReviews() {
  const [, t] = await Promise.all([pageUser(["admin", "moderator"]), getT()]);
  const r = schema.reviews;
  const rows = await db.select({ r, by: schema.users.email }).from(r).innerJoin(schema.users, eq(schema.users.id, r.reviewerId)).where(isNotNull(r.reportedAt)).orderBy(desc(r.reportedAt));
  return (<div className="max-w-4xl space-y-4"><h1 className="text-2xl">{t("admin.reviewsTitle")}</h1>
    {rows.length ? <ul className="space-y-3">{rows.map(({ r: x, by }) => (
      <li key={x.id} className="card space-y-2 p-5 text-sm">
        <p className="font-semibold text-navy"><span className="text-gold">{"★".repeat(x.rating)}</span> {t("admin.byUser", { email: by })} {x.hidden && <span className="badge ms-1 bg-red-100 text-red-800">{t("contracts.hidden")}</span>}</p>
        {x.comment && <p>“{x.comment}”</p>}
        <p className="rounded bg-amber-50 p-2 text-amber-900"><strong>{t("admin.report")}</strong> {x.reportReason} · {timeAgo(x.reportedAt, t)}</p>
        <div className="flex flex-wrap items-center gap-3"><Link href={`/dashboard/contracts/${x.contractId}`} className="text-brand underline underline-offset-2">{t("admin.viewContract")}</Link><ReviewModeration id={x.id} hidden={x.hidden} /></div>
      </li>))}</ul> : <Empty title={t("admin.noReported")} />}
  </div>);
}
