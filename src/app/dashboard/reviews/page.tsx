import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Empty, Stat, timeAgo } from "@/components/ui";
import { getT } from "@/i18n/server";
export const dynamic = "force-dynamic";
export default async function Reviews() {
  const [user, t] = await Promise.all([pageUser(), getT()]);
  const r = schema.reviews;
  const q = (received: boolean) => db.select({ r, title: schema.contracts.title, name: schema.users.fullName })
    .from(r).innerJoin(schema.contracts, eq(schema.contracts.id, r.contractId))
    .innerJoin(schema.users, eq(schema.users.id, received ? r.reviewerId : r.revieweeId))
    .where(eq(received ? r.revieweeId : r.reviewerId, user.id)).orderBy(desc(r.createdAt));
  const [received, given] = await Promise.all([q(true), q(false)]);
  const visible = received.filter((x) => !x.r.hidden);
  const avg = (k: "rating" | "professionalism" | "communication" | "quality" | "onTime") => visible.length ? (visible.reduce((s, x) => s + x.r[k], 0) / visible.length).toFixed(1) : "—";
  const List = ({ rows, who }: { rows: typeof received; who: string }) => rows.length ? <ul className="card divide-y divide-slate-100">{rows.map(({ r: x, title, name }) => (
    <li key={x.id} className="p-4 text-sm"><p className="font-semibold text-navy"><Link href={`/dashboard/contracts/${x.contractId}`} className="text-navy">{title}</Link> <span className="text-gold">{"★".repeat(x.rating)}</span>{x.hidden && <span className="badge ms-2 bg-red-100 text-red-800">{t("reviewsPage.hiddenByAdmin")}</span>}</p>
      <p className="text-xs text-slate-500">{t(who, { name })} · {timeAgo(x.createdAt, t)}</p>{x.comment && <p className="mt-1">{x.comment}</p>}</li>))}</ul> : <Empty title={t("reviewsPage.emptyTitle")}>{t("reviewsPage.emptyBody")}</Empty>;
  return (<div className="max-w-4xl space-y-6">
    <h1 className="text-2xl">{t("reviewsPage.title")}</h1>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
      <Stat label={t("reviewsPage.overall")} value={avg("rating")} hint={t(visible.length === 1 ? "reviewsPage.count_one" : "reviewsPage.count_other", { n: visible.length })} /><Stat label={t("reviewsPage.professionalism")} value={avg("professionalism")} />
      <Stat label={t("reviewsPage.communication")} value={avg("communication")} /><Stat label={t("reviewsPage.quality")} value={avg("quality")} /><Stat label={t("reviewsPage.onTime")} value={avg("onTime")} />
    </div>
    <section aria-labelledby="rr-h"><h2 id="rr-h" className="mb-3 text-lg">{t("reviewsPage.received")}</h2><List rows={received} who="reviewsPage.from" /></section>
    <section aria-labelledby="rg-h"><h2 id="rg-h" className="mb-3 text-lg">{t("reviewsPage.given")}</h2><List rows={given} who="reviewsPage.for" /></section>
  </div>);
}
