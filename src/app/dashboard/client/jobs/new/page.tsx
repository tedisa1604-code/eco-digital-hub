import { pageUser } from "@/lib/session-guard";
import { activeCategories } from "@/lib/categories";
import { JobForm } from "@/components/dash/job-form";
import { Alert } from "@/components/ui";
export const metadata = { title: "Post a job" };
export default async function NewJob() {
  const user = await pageUser("client");
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl">Post a job</h1>
      {!user.emailVerified ? <Alert kind="warning">Verify your email address to post jobs.</Alert> : <JobForm categories={await activeCategories()} />}
    </div>
  );
}
