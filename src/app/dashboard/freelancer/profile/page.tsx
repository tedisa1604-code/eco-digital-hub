import Link from "next/link";
import { pageUser } from "@/lib/session-guard";
import { loadAccount, loadFreelancer, completion } from "@/lib/profile";
import { activeCategories } from "@/lib/categories";
import { Alert } from "@/components/ui";
import { AccountForm, AvatarUpload, FreelancerProfileForm } from "@/components/dash/profile-forms";
import type { SP } from "@/lib/params";
import { getT } from "@/i18n/server";

export default async function FreelancerSettings({ searchParams }: { searchParams: SP }) {
  const [user, t] = await Promise.all([pageUser("freelancer"), getT()]);
  const [u, f, cats] = await Promise.all([loadAccount(user.id), loadFreelancer(user.id), activeCategories()]);
  const c = completion(u, f);
  const p = f.profile;
  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl">{t("settings.freelancerTitle")}</h1>
        {p?.title && <Link href={`/freelancers/${user.id}`} className="btn-secondary no-underline">{t("settings.viewPublic")}</Link>}</div>
      {(await searchParams).welcome && <Alert kind="success">{t("settings.welcomeFreelancer", { email: u.email })}</Alert>}
      <div className="card p-5">
        <div className="flex items-center justify-between text-sm"><span className="font-semibold text-navy">{t("settings.complete", { pct: c.pct })}</span>{p?.verifiedAt && <span className="badge bg-brand-light text-brand-dark">{t("settings.verifiedBadge")}</span>}</div>
        <div className="mt-2 h-2 rounded-full bg-slate-200" role="progressbar" aria-valuenow={c.pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("settings.completionLabel")}><div className="h-2 rounded-full bg-brand" style={{ width: `${c.pct}%` }} /></div>
        {c.missing.length > 0 && <p className="mt-2 text-xs">{t("settings.stillToAdd", { items: c.missing.map((k) => t(k)).join(", ") })}</p>}
      </div>
      <section className="card space-y-6 p-6" aria-labelledby="acc-h"><h2 id="acc-h" className="text-lg">{t("settings.personal")}</h2>
        <AvatarUpload name={u.fullName} url={u.avatarUrl} /><AccountForm initial={u} /></section>
      <section className="card p-6" aria-labelledby="fp-h"><h2 id="fp-h" className="mb-4 text-lg">{t("settings.professional")}</h2>
        <FreelancerProfileForm categories={cats} initial={{ title: p?.title ?? null, bio: p?.bio ?? null, experience: p?.experience ?? null, education: p?.education ?? null,
          languages: p?.languages ?? [], hourlyRate: p?.hourlyRate ?? null, rateCurrency: p?.rateCurrency ?? "USD", availability: p?.availability ?? "as_needed",
          skills: f.skills, categoryIds: f.categoryIds, yearsExperience: p?.yearsExperience ?? null, employmentStatus: p?.employmentStatus ?? null,
          workArrangement: p?.workArrangement ?? null, certifications: p?.certifications ?? null, serviceDescription: p?.serviceDescription ?? null, headline: p?.headline ?? null,
          portfolioUrl: p?.portfolioUrl ?? null, linkedinUrl: p?.linkedinUrl ?? null, otherLinks: p?.otherLinks ?? [], searchVisible: p?.searchVisible ?? true }} /></section>
    </div>
  );
}
