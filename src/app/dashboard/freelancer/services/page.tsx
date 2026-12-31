import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { activeCategories } from "@/lib/categories";
import { feeQuote } from "@/lib/payments/fees";
import { ServiceManager } from "@/components/market/service-actions";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
/** The freelancer's own ready-made services: add, edit, pause and delete. */
export default async function MyServices() {
  const user = await pageUser("freelancer");
  const s = schema.services;
  const [t, categories, fee, items] = await Promise.all([getT(), activeCategories(), feeQuote(0),
    db.select({ id: s.id, title: s.title, description: s.description, categoryId: s.categoryId, price: s.price, currency: s.currency, deliveryDays: s.deliveryDays, revisions: s.revisions, isActive: s.isActive, removed: s.removedByAdmin })
      .from(s).where(eq(s.freelancerId, user.id)).orderBy(desc(s.createdAt))]);
  return (<div className="max-w-4xl"><h1 className="text-2xl">{t("services.yours")}</h1><p className="mb-6 mt-1 text-sm">{t("services.yoursIntro")}</p>
    <ServiceManager items={items} categories={categories} feePct={fee.freelancerPct} /></div>);
}
