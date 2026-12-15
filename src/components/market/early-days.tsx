import Link from "next/link";
import type { TFn } from "@/i18n/core";

/**
 * Honest "we're just starting" panel for a young marketplace: invites the first clients and freelancers
 * instead of showing an empty-looking page. Shown only while there are few open jobs or profiles.
 */
export function EarlyDays({ t, focus }: { t: TFn; focus: "jobs" | "talent" | "home" }) {
  return (
    <aside className="rounded-2xl border border-brand/30 bg-brand-light p-6" aria-labelledby={`early-${focus}`}>
      <p className="badge bg-white text-brand-dark">{t("early.badge")}</p>
      <h2 id={`early-${focus}`} className="mt-3 text-xl">{t(focus === "talent" ? "early.talentTitle" : focus === "jobs" ? "early.jobsTitle" : "early.homeTitle")}</h2>
      <p className="mt-2 max-w-2xl text-sm">{t("early.body")}</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Link href="/register?role=client" className="btn-primary no-underline">{t("early.postJob")}</Link>
        <Link href="/register?role=freelancer" className="btn-secondary no-underline">{t("early.createProfile")}</Link>
      </div>
      <p className="mt-3 text-xs text-slate-600">{t("early.free")}</p>
    </aside>
  );
}
