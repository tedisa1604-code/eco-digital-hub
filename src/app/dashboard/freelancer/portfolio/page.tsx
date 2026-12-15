import { desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { PortfolioManager } from "@/components/dash/profile-forms";
import { getT } from "@/i18n/server";
export const dynamic = "force-dynamic";
export default async function Portfolio() {
  const user = await pageUser("freelancer");
  const items = await db.select().from(schema.portfolios).where(eq(schema.portfolios.freelancerId, user.id)).orderBy(desc(schema.portfolios.createdAt));
  const files = items.length ? await db.select({ id: schema.portfolioAttachments.id, fileName: schema.portfolioAttachments.fileName, mimeType: schema.portfolioAttachments.mimeType, pid: schema.portfolioAttachments.portfolioId })
    .from(schema.portfolioAttachments).where(inArray(schema.portfolioAttachments.portfolioId, items.map((i) => i.id))) : [];
  return (<div className="max-w-4xl"><h1 className="mb-6 text-2xl">{(await getT())("portfolioPage.title")}</h1>
    <PortfolioManager items={items.map((i) => ({ id: i.id, title: i.title, description: i.description, url: i.url, files: files.filter((f) => f.pid === i.id) }))} /></div>);
}
