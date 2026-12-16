import Link from "next/link";
import { pageUser } from "@/lib/session-guard";
import { interviewsFor } from "@/lib/interviews";
import { InterviewActions } from "@/components/dash/interviews";
import { Empty, StatusBadge } from "@/components/ui";
import { getT, getLocale } from "@/i18n/server";
import { formatDateTime } from "@/i18n/dates";

export const dynamic = "force-dynamic";
export async function generateMetadata() { return { title: (await getT())("interviews.title"), robots: { index: false } }; }

/** Interviews for both sides: upcoming first (with how to join), then past ones. */
export default async function InterviewsPage() {
  const [user, t, locale] = await Promise.all([pageUser(), getT(), getLocale()]);
  const all = await interviewsFor(user.id);
  const now = Date.now();
  const upcoming = all.filter((r) => r.i.status === "scheduled" && r.i.scheduledAt && r.i.scheduledAt.getTime() + r.i.durationMinutes * 60_000 > now).reverse();
  const rest = all.filter((r) => !upcoming.includes(r));
  const Card = ({ r }: { r: (typeof all)[number] }) => {
    const isClient = r.clientId === user.id;
    const past = !!r.i.scheduledAt && r.i.scheduledAt.getTime() < now;
    const badge = r.i.status === "cancelled" ? ["withdrawn", t("interviews.s_cancelled")] : r.i.status === "completed" ? ["accepted", t("interviews.s_completed")]
      : r.i.response === "accepted" ? ["accepted", t("interviews.r_accepted")] : r.i.response === "declined" ? ["rejected", t("interviews.r_declined")] : ["submitted", t("interviews.r_pending")];
    const link = r.i.meetingType === "video" && r.i.meetingDetails?.startsWith("https://");
    return (
      <li className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-lg font-semibold text-navy">{r.i.scheduledAt ? formatDateTime(r.i.scheduledAt, locale) : "—"} <span className="text-sm font-normal text-slate-500">· {t("interviews.minutes", { n: r.i.durationMinutes })} · {t("interviews.eatShort")}</span></p>
            <p className="text-sm">{t(isClient ? "interviews.withFreelancer" : "interviews.withClient", { name: isClient ? r.freelancer : r.client })} · <Link href={isClient ? `/dashboard/client/jobs/${r.jobId}` : `/jobs/${r.jobId}`} className="text-brand underline underline-offset-2">{r.jobTitle}</Link></p></div>
          <StatusBadge status={badge[0]} label={badge[1]} />
        </div>
        <p className="mt-2 text-sm"><span className="font-semibold">{t(`interviews.m_${r.i.meetingType}`)}:</span>{" "}
          {link ? <a href={r.i.meetingDetails!} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-brand">{r.i.meetingDetails}</a> : <span className="break-words">{r.i.meetingDetails}</span>}</p>
        {r.i.notes && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{r.i.notes}</p>}
        {r.i.responseNote && <p className="mt-1 text-sm text-slate-600">“{r.i.responseNote}”</p>}
        {r.i.status === "scheduled" && <InterviewActions id={r.i.id} isClient={isClient} response={r.i.response} past={past} />}
      </li>);
  };
  return (
    <div className="space-y-6">
      <h1 className="text-2xl">{t("interviews.title")}</h1>
      <p className="max-w-3xl text-sm">{t("interviews.intro")}</p>
      <section aria-labelledby="up-h"><h2 id="up-h" className="mb-3 text-lg">{t("interviews.upcoming", { n: upcoming.length })}</h2>
        {upcoming.length ? <ul className="space-y-3">{upcoming.map((r) => <Card key={r.i.id} r={r} />)}</ul> : <Empty title={t("interviews.none")} />}</section>
      {rest.length > 0 && <section aria-labelledby="past-h"><h2 id="past-h" className="mb-3 text-lg">{t("interviews.past")}</h2><ul className="space-y-3">{rest.map((r) => <Card key={r.i.id} r={r} />)}</ul></section>}
    </div>
  );
}
