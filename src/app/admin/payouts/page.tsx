import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { balances, type Destination } from "@/lib/payouts";
import { formatMoney } from "@/lib/validators";
import { PayoutAdmin } from "@/components/dash/payouts";
import { Empty, StatusBadge } from "@/components/ui";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";

export const dynamic = "force-dynamic";
const badge = (s: string) => s === "paid" ? "accepted" : s === "rejected" ? "rejected" : "submitted";
const dest = (raw: string) => { try { return JSON.parse(raw) as Destination; } catch { return null; } };

/** Admin payout queue: open requests first, with the full destination and the freelancer's current available balance. */
export default async function AdminPayouts() {
  const [, t, locale] = await Promise.all([pageUser("admin"), getT(), getLocale()]);
  const w = schema.withdrawals, u = schema.users;
  const rows = await db.select({ w, name: u.fullName, email: u.email }).from(w).innerJoin(u, eq(u.id, w.freelancerId)).orderBy(desc(w.createdAt)).limit(300);
  const open = rows.filter((r) => r.w.status === "requested" || r.w.status === "approved");
  const done = rows.filter((r) => !open.includes(r));
  const bal = new Map(await Promise.all([...new Set(open.map((r) => r.w.freelancerId))].map(async (id) => [id, await balances(id)] as const)));
  const Row = ({ r, actions }: { r: (typeof rows)[number]; actions: boolean }) => {
    const d = dest(r.w.destination);
    return (<tr className="align-top">
      <td className="p-3 whitespace-nowrap">{formatDate(r.w.createdAt, locale)}</td>
      <td className="p-3"><span className="font-semibold text-navy">{r.name}</span><span className="block text-xs text-slate-500">{r.email}</span></td>
      <td className="p-3 text-xs">{d ? (d.method === "bank" ? <>{d.bank}<br />{d.accountName}<br /><span className="font-mono">{d.accountNumber}</span></> : <>Telebirr<br />{d.accountName}<br /><span className="font-mono">{d.phone}</span></>) : "—"}</td>
      <td className="p-3 text-right whitespace-nowrap font-semibold">{formatMoney(r.w.amount, r.w.currency)}
        {actions && <span className="block text-xs font-normal text-slate-500">{t("payouts.adminAvailable", { amount: formatMoney((bal.get(r.w.freelancerId)?.[r.w.currency]?.available ?? 0) + Number(r.w.amount), r.w.currency) })}</span>}</td>
      <td className="p-3">{actions ? <PayoutAdmin id={r.w.id} /> : <><StatusBadge status={badge(r.w.status)} label={t(`payouts.st_${r.w.status}`)} />
        {r.w.payoutReference && <span className="block font-mono text-xs text-slate-500">{r.w.payoutReference}</span>}{r.w.adminNote && <span className="block text-xs text-slate-500">{r.w.adminNote}</span>}</>}</td>
    </tr>);
  };
  const Table = ({ list, actions }: { list: typeof rows; actions: boolean }) => (
    <div className="card overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm">
      <thead className="bg-canvas text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3">{t("paymentsPage.date")}</th><th scope="col" className="p-3">{t("payouts.freelancer")}</th>
        <th scope="col" className="p-3">{t("payouts.to")}</th><th scope="col" className="p-3 text-right">{t("payouts.amount")}</th><th scope="col" className="p-3">{actions ? t("payouts.action") : t("paymentsPage.status")}</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{list.map((r) => <Row key={r.w.id} r={r} actions={actions} />)}</tbody></table></div>);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl">{t("payouts.adminTitle")}</h1>
      <p className="max-w-3xl text-sm">{t("payouts.adminIntro")}</p>
      <section aria-labelledby="open-h"><h2 id="open-h" className="mb-3 text-lg">{t("payouts.adminOpen", { n: open.length })}</h2>
        {open.length ? <Table list={open} actions /> : <Empty title={t("payouts.adminNoneOpen")} />}</section>
      {done.length > 0 && <section aria-labelledby="done-h"><h2 id="done-h" className="mb-3 text-lg">{t("payouts.adminDone")}</h2><Table list={done} actions={false} /></section>}
    </div>
  );
}
