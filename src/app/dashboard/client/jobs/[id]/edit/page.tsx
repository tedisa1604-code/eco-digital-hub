import { notFound } from "next/navigation";
import { pageUser } from "@/lib/session-guard";
import { activeCategories } from "@/lib/categories";
import { getJob } from "@/lib/jobs";
import { JobForm } from "@/components/dash/job-form";
import { getT } from "@/i18n/server";
export default async function EditJob({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageUser("client");
  const d = await getJob((await params).id, { id: user.id, roles: [] });
  if (!d?.isOwner || ["closed", "completed", "cancelled", "in_progress"].includes(d.job.status)) notFound();
  const j = d.job;
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl">{(await getT())("clientJob.editJob")}</h1>
      <JobForm categories={await activeCategories()} initial={{ ...j, skills: d.skills }} />
    </div>
  );
}
