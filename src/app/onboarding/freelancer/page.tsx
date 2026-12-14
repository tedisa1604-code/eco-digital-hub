import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { loadAccount, loadFreelancer } from "@/lib/profile";
import { activeCategories } from "@/lib/categories";
import { FreelancerWizard } from "@/components/onboarding/freelancer-wizard";
import { getT } from "@/i18n/server";
export async function generateMetadata() { return { title: (await getT())("onboarding.metaTitle") }; }
export const dynamic = "force-dynamic";
export default async function Onboarding() {
  const user = await pageUser("freelancer");
  const [u, f, cats, [fee]] = await Promise.all([loadAccount(user.id), loadFreelancer(user.id), activeCategories(),
    db.select({ percent: schema.platformFees.percent }).from(schema.platformFees).where(and(eq(schema.platformFees.appliesTo, "freelancer"), eq(schema.platformFees.isActive, true))).limit(1)]);
  const p = f.profile;
  return <FreelancerWizard categories={cats} feePercent={Number(fee?.percent ?? 0)} initial={{
    fullName: u.fullName, phone: u.phone ?? "", country: u.country ?? "", region: u.region ?? "", city: u.city ?? "", avatarUrl: u.avatarUrl,
    title: p?.title ?? "", bio: p?.bio ?? "", experience: p?.experience ?? "", education: p?.education ?? "", languages: p?.languages ?? [],
    hourlyRate: p?.hourlyRate ?? "", rateCurrency: p?.rateCurrency ?? "USD", availability: p?.availability ?? "as_needed",
    skills: f.skills, categoryIds: f.categoryIds }} />;
}
