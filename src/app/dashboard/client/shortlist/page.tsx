import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { formatMoney } from "@/lib/validators";
import { Avatar, Empty } from "@/components/ui";
import { ShortlistButton } from "@/components/market/client-actions";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export default async function Shortlist() {
  const [user, t] = await Promise.all([pageUser("client"), getT()]);
  const rows = await db.select({ id: schema.users.id, fullName: schema.users.fullName, avatarUrl: schema.users.avatarUrl, country: schema.users.country,
    title: schema.freelancerProfiles.title, headline: schema.freelancerProfiles.headline, rate: schema.freelancerProfiles.hourlyRate, cur: schema.freelancerProfiles.rateCurrency })
    .from(schema.shortlists).innerJoin(schema.users, eq(schema.users.id, schema.shortlists.freelancerId))
    .leftJoin(schema.freelancerProfiles, eq(schema.freelancerProfiles.userId, schema.users.id))
    .where(eq(schema.shortlists.clientId, user.id)).orderBy(desc(schema.shortlists.createdAt));
  return (<div>
    <h1 className="mb-6 text-2xl">{t("shortlistPage.title")}</h1>
    {rows.length ? <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map((r) => (
      <li key={r.id} className="card space-y-3 p-5">
        <div className="flex items-center gap-3"><Avatar name={r.fullName} url={r.avatarUrl} size={48} />
          <div><Link href={`/freelancers/${r.id}`} className="font-semibold text-navy">{r.fullName}</Link><p className="text-sm">{r.headline || r.title}</p></div></div>
        <p className="text-sm">{r.country} · {r.rate ? `${formatMoney(r.rate, r.cur!)}${t("common.perHour")}` : t("talent.rateOnRequest")}</p>
        <ShortlistButton freelancerId={r.id} shortlisted />
      </li>))}</ul> : <Empty title={t("shortlistPage.emptyTitle")}><Link href="/freelancers" className="font-semibold text-brand">{t("shortlistPage.emptyLink")}</Link> {t("shortlistPage.emptyBody")}</Empty>}
  </div>);
}
