import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { Empty, Stat, timeAgo } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Reviews() {
  const user = await pageUser();
  const r = schema.reviews;
  const q = (received: boolean) => db.select({ r, title: schema.contracts.title, name: schema.users.fullName })
    .from(r).innerJoin(schema.contracts, eq(schema.contracts.id, r.contractId))
    .innerJoin(schema.users, eq(schema.users.id, received ? r.reviewerId : r.revieweeId))
    .where(eq(received ? r.revieweeId : r.reviewerId, user.id)).orderBy(desc(r.createdAt));
  const [received, given] = await Promise.all([q(true), q(false)]);
  const visible = received.filter((x) => !x.r.hidden);
  const avg = (k: "rating" | "professionalism" | "communication" | "quality" | "onTime") => visible.length ? (visible.reduce((s, x) => s + x.r[k], 0) / visible.length).toFixed(1) : "—";
  const List = ({ rows, who }: { rows: typeof received; who: string }) => rows.length ? <ul className="card divide-y divide-slate-100">{rows.map(({ r: x, title, name }) => (
    <li key={x.id} className="p-4 text-sm"><p className="font-semibold text-navy"><Link href={`/dashboard/contracts/${x.contractId}`} className="text-navy">{title}</Link> <span className="text-gold">{"★".repeat(x.rating)}</span>{x.hidden && <span className="badge ml-2 bg-red-100 text-red-800">Hidden by admin</span>}</p>
      <p className="text-xs text-slate-500">{who} {name} · {timeAgo(x.createdAt)}</p>{x.comment && <p className="mt-1">{x.comment}</p>}</li>))}</ul> : <Empty title="Nothing here yet">Reviews appear after contracts are completed.</Empty>;
  return (<div className="max-w-4xl space-y-6">
    <h1 className="text-2xl">Reviews</h1>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
      <Stat label="Overall" value={avg("rating")} hint={`${visible.length} reviews`} /><Stat label="Professionalism" value={avg("professionalism")} />
      <Stat label="Communication" value={avg("communication")} /><Stat label="Quality" value={avg("quality")} /><Stat label="On time" value={avg("onTime")} />
    </div>
    <section aria-labelledby="rr-h"><h2 id="rr-h" className="mb-3 text-lg">Reviews you received</h2><List rows={received} who="From" /></section>
    <section aria-labelledby="rg-h"><h2 id="rg-h" className="mb-3 text-lg">Reviews you gave</h2><List rows={given} who="For" /></section>
  </div>);
}
