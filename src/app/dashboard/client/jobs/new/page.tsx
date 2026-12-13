import { pageUser } from "@/lib/session-guard";
import { activeCategories } from "@/lib/categories";
import { JobWizard } from "@/components/onboarding/job-wizard";
import type { SP } from "@/lib/params";
export const metadata = { title: "Post a job" };
export default async function NewJob({ searchParams }: { searchParams: SP }) {
  await pageUser("client");
  return <JobWizard categories={await activeCategories()} welcome={!!(await searchParams).welcome} />;
}
