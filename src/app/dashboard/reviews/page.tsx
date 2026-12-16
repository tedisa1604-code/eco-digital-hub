import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Empty, Stat, timeAgo } from "@/components/ui";
import { getT } from "@/i18n/server";
import { ReplyToReview } from "@/components/dash/contract-actions";
import { reviewVisibleSql } from "@/lib/reputation";
export const dynamic = "force-dynamic";
export default async function Reviews() {
  const [user, t] = await Promise.all([pageUser(), getT()]);
  const r = schema.reviews;
  const q = (received: boolean) => db.select({ r, title: schema.contracts.title, name: schema.users.fullName, shown: sql<boolean>`${reviewVisibleSql("reviews")}` })
    .from(r).innerJoin(schema.contracts, eq(schema.contracts.id, r.contractId))
    .innerJoin(schema.users, eq(schema.users.id, received ? r.reviewerId : r.revieweeId))
    .where(eq(received ? r.revieweeId : r.reviewerId, user.id)).orderBy(desc(r.createdAt));
  const [allReceived, given] = await Promise.all([q(true), q(false)]);
  // Blind reviews: one the other side wrote stays sealed until you review them too, or 14 days pass.
  const received = allReceived.filter((x) => x.shown || x.r.hidden);
  const sealed = allReceived.length - received.length;
  const visible = received.filter((x) => !x.r.hidden);
  const avg = (k: "rating" | "professionalism" | "communication" | "quality" | "onTime") => visible.length ? (visible.reduce((s, x) => s + x.r[k], 0) / visible.length).toFixed(1) : "—";
  const List = ({ rows, who, canReply = false }: { rows: typeof allReceived; who: string; canReply?: boolean }) => rows.length ? <ul className="card divide-y divide-slate-100">{rows.map(({ r: x, title, name }) => (
    <li key={x.id} className="p-4 text-sm"><p className="font-semibold text-navy"><Link href={`/dashboard/contracts/${x.contractId}`} className="text-navy">{title}</Link> <span className="text-gold">{"★".repeat(x.rating)}</span>{x.hidden && <span className="badge ms-2 bg-red-100 text-red-800">{t("reviewsPage.hiddenByAdmin")}</span>}</p>
      <p className="text-xs text-slate-500">{t(who, { name })} · {timeAgo(x.createdAt, t)}</p>{x.comment && <p className="mt-1">{x.comment}</p>}{x.reply && <p className="mt-2 border-s-2 border-brand-light ps-3 text-slate-700"><span className="font-semibold">{t("reviewsPage.replyLabel")}</span> {x.reply}</p>}{canReply && !x.reply && !x.hidden && <div className="mt-2"><ReplyToReview reviewId={x.id} /></div>}</li>))}</ul> : <Empty title={t("reviewsPage.emptyTitle")}>{t("reviewsPage.emptyBody")}</Empty>;
  return (<div className="max-w-4xl space-y-6">
    <h1 className="text-2xl">{t("reviewsPage.title")}</h1>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
      <Stat label={t("reviewsPage.overall")} value={avg("rating")} hint={t(visible.length === 1 ? "reviewsPage.count_one" : "reviewsPage.count_other", { n: visible.length })} /><Stat label={t("reviewsPage.professionalism")} value={avg("professionalism")} />
      <Stat label={t("reviewsPage.communication")} value={avg("communication")} /><Stat label={t("reviewsPage.quality")} value={avg("quality")} /><Stat label={t("reviewsPage.onTime")} value={avg("onTime")} />
    </div>
    <section aria-labelledby="rr-h"><h2 id="rr-h" className="mb-3 text-lg">{t("reviewsPage.received")}</h2>{sealed > 0 && <p className="mb-3 rounded-lg bg-brand-light p-3 text-sm text-navy">{t(sealed === 1 ? "reviewsPage.sealed_one" : "reviewsPage.sealed_other", { n: sealed })}</p>}<List rows={received} who="reviewsPage.from" canReply /></section>
    <section aria-labelledby="rg-h"><h2 id="rg-h" className="mb-3 text-lg">{t("reviewsPage.given")}</h2><List rows={given} who="reviewsPage.for" /></section>
  </div>);
}
