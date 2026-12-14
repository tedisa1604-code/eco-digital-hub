import { pageUser } from "@/lib/session-guard";
import { activeCategories } from "@/lib/categories";
import { JobWizard } from "@/components/onboarding/job-wizard";
import type { SP } from "@/lib/params";
import { getT } from "@/i18n/server";
export async function generateMetadata() { return { title: (await getT())("clientJob.postJob") }; }
export default async function NewJob({ searchParams }: { searchParams: SP }) {
  await pageUser("client");
  return <JobWizard categories={await activeCategories()} welcome={!!(await searchParams).welcome} />;
}
