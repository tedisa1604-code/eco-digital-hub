import { pageUser } from "@/lib/session-guard";
import { referralCode, referralStats } from "@/lib/referrals";
import { ShareButtons } from "@/components/market/share";
import { CopyField } from "@/components/dash/copy-field";
import { getT, getLocale } from "@/i18n/server";
import { formatDate } from "@/i18n/dates";

export const dynamic = "force-dynamic";
export async function generateMetadata() { return { title: (await getT())("invite.title"), robots: { index: false } }; }

/** Invite friends: a personal link, who joined through it, and this month's top inviters. */
export default async function InvitePage() {
  const [user, t, locale] = await Promise.all([pageUser(), getT(), getLocale()]);
  const [code, stats] = await Promise.all([referralCode(user.id), referralStats(user.id)]);
  const base = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  const path = `/register?ref=${code}`;
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl bg-navy p-6 text-white sm:p-8">
        <h1 className="text-2xl font-semibold text-white sm:text-3xl">{t("invite.title")}</h1>
        <p className="mt-2 max-w-2xl text-slate-200">{t("invite.lead")}</p>
        <div className="mt-5 max-w-xl"><CopyField value={`${base}${path}`} label={t("invite.yourLink")} /></div>
        <div className="mt-4 rounded-xl bg-white p-3 text-navy"><ShareButtons base={base} path={path} text={t("invite.shareText")} /></div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="card p-5" aria-labelledby="inv-list">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="inv-list" className="text-lg">{t("invite.yourInvites")}</h2>
            <dl className="flex gap-6 text-sm">
              <div><dt className="text-slate-500">{t("invite.joined")}</dt><dd className="text-2xl font-semibold text-navy">{stats.joined}</dd></div>
              <div><dt className="text-slate-500">{t("invite.confirmed")}</dt><dd className="text-2xl font-semibold text-brand">{stats.confirmed}</dd></div>
            </dl>
          </div>
          {stats.invited.length ? <ul className="mt-4 divide-y divide-slate-100 text-sm">{stats.invited.map((i, k) => (
            <li key={k} className="flex items-center justify-between gap-3 py-3">
              <span><span className="font-semibold text-navy">{i.name}</span> <span className="text-slate-500">· {t(i.role === "client" ? "dashNav.client" : "dashNav.freelancer")}</span>
                <span className="block text-xs text-slate-500">{formatDate(i.at, locale)}</span></span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${i.verified ? "bg-brand-light text-brand-dark" : "bg-slate-100 text-slate-600"}`}>
                {i.verified ? t("invite.statusConfirmed") : t("invite.statusPending")}</span>
            </li>))}</ul>
            : <p className="mt-4 text-sm">{t("invite.none")}</p>}
          <p className="mt-4 text-xs text-slate-500">{t("invite.howCounts")}</p>
        </section>

        <section className="card p-5" aria-labelledby="inv-board">
          <h2 id="inv-board" className="text-lg">{t("invite.leaderboard")}</h2>
          <p className="text-xs text-slate-500">{t("invite.leaderboardHint")}</p>
          {stats.leaderboard.length ? <ol className="mt-3 space-y-2 text-sm">{stats.leaderboard.map((r) => (
            <li key={r.rank} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${r.me ? "bg-brand-light" : "bg-canvas"}`}>
              <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${r.rank === 1 ? "bg-gold text-navy" : "bg-white text-navy"}`}>{r.rank}</span>
              <span className="flex-1 font-medium text-navy">{r.name}{r.me && ` (${t("invite.you")})`}</span>
              <span className="font-semibold">{r.n}</span>
            </li>))}</ol>
            : <p className="mt-3 text-sm">{t("invite.boardEmpty")}</p>}
        </section>
      </div>
    </div>
  );
}
