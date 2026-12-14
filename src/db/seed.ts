/* Seeds reference data (categories, skills, fees, settings) and the first admin.
   Run: npm run db:seed        Demo accounts for testing: SEED_DEMO=1 npm run db:seed (never in production). */
import { eq, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, pool, schema } from "./index";
import { importPaymentAccounts } from "./payment-accounts-import";

const CATEGORIES = [
  "Web Development", "Mobile App Development", "Graphic Design", "UI/UX Design", "Digital Marketing",
  "Social Media Management", "Content Writing", "Translation", "Video Editing", "Photography", "Data Entry",
  "Virtual Assistance", "Administrative Support", "Accounting and Finance", "AI and Automation", "Data Analysis",
  "Education and Training", "Research and Consultancy", "Customer Support", "Other Professional Services",
];
const SKILLS = [
  "JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Python", "Django", "PHP", "Laravel", "WordPress",
  "Flutter", "React Native", "Kotlin", "Swift", "Figma", "Adobe Photoshop", "Adobe Illustrator", "Branding",
  "SEO", "Google Ads", "Facebook Ads", "Copywriting", "Technical Writing", "Amharic", "Afaan Oromo", "Tigrinya",
  "English", "French", "Arabic", "Video Editing", "Premiere Pro", "Photography", "Excel", "Data Entry",
  "QuickBooks", "Bookkeeping", "Machine Learning", "Power BI", "SQL", "Customer Service", "Research", "Project Management",
];
export const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

async function upsertUser(email: string, password: string, fullName: string, role: "client" | "freelancer" | "admin", extra: Partial<typeof schema.users.$inferInsert> = {}) {
  const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (existing) return existing;
  const [u] = await db.insert(schema.users).values({
    email, fullName, primaryRole: role, passwordHash: await bcrypt.hash(password, 12),
    emailVerifiedAt: new Date(), termsAcceptedAt: new Date(), ...extra,
  }).returning();
  await db.insert(schema.userRoles).values({ userId: u.id, role });
  return u;
}

async function main() {
  await db.insert(schema.categories)
    .values(CATEGORIES.map((name, i) => ({ name, slug: slugify(name), sortOrder: i })))
    .onConflictDoNothing();
  await db.insert(schema.skills).values(SKILLS.map((name) => ({ name, slug: slugify(name) }))).onConflictDoNothing();

  const fees = await db.select().from(schema.platformFees);
  if (!fees.length) {
    await db.insert(schema.platformFees).values([
      { name: "Freelancer service fee", percent: "10.00", appliesTo: "freelancer" },
      { name: "Client marketplace fee", percent: "3.00", appliesTo: "client" },
    ]);
  }
  await db.insert(schema.platformSettings).values([
    { key: "site_name", value: "Eco Digital Hub" },
    { key: "support_email", value: "support@ecodigitalhub.example" },
    { key: "payments_enabled", value: false },
    { key: "usd_etb_rate", value: { rate: null, source: null, updatedAt: null } },
  ]).onConflictDoNothing();

  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const a = await upsertUser(ADMIN_EMAIL.toLowerCase(), ADMIN_PASSWORD, "Platform Admin", "admin");
    console.log(`Admin ready: ${a.email}`);
  } else console.warn("ADMIN_EMAIL / ADMIN_PASSWORD not set — no admin created.");

  // EXTRA_ADMIN_EMAILS: comma-separated emails of people who registered normally (their own password)
  // and should also have administrator access. Only existing, active, verified accounts are promoted.
  for (const raw of (process.env.EXTRA_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)) {
    const [u] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${raw}`);
    if (!u) { console.warn(`Extra admin ${raw}: no account yet — register with this email, then restart.`); continue; }
    if (u.status !== "active" || !u.emailVerifiedAt) { console.warn(`Extra admin ${raw}: account must be active and email-verified.`); continue; }
    const added = await db.insert(schema.userRoles).values({ userId: u.id, role: "admin" }).onConflictDoNothing().returning();
    if (added.length) await db.insert(schema.auditLogs).values({ action: "admin.role_granted", entityType: "user", entityId: u.id, meta: { via: "EXTRA_ADMIN_EMAILS" } });
    console.log(`Extra admin ready: ${raw}`);
  }

  if (process.env.SEED_DEMO === "1") {
    if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo data in production");
    const pw = "Demo!Pass2026";
    const client = await upsertUser("client@demo.test", pw, "Selam Tadesse", "client", { country: "Ethiopia", city: "Addis Ababa" });
    await db.insert(schema.clientProfiles).values({ userId: client.id, organization: "Green Horizon NGO", clientType: "ngo", hiringNeeds: "Websites and content for environmental programs." }).onConflictDoNothing();
    const fl = await upsertUser("freelancer@demo.test", pw, "Dawit Bekele", "freelancer", { country: "Ethiopia", city: "Bahir Dar" });
    await db.insert(schema.freelancerProfiles).values({
      userId: fl.id, title: "Full-stack web developer", bio: "I build fast, accessible websites for NGOs and small businesses.",
      experience: "5 years building web apps", education: "BSc Computer Science, Bahir Dar University",
      languages: ["Amharic", "English"], hourlyRate: "25.00", rateCurrency: "USD", availability: "part_time",
    }).onConflictDoNothing();
    const sk = await db.select().from(schema.skills);
    const pick = sk.filter((s) => ["React", "Next.js", "Node.js", "WordPress"].includes(s.name));
    await db.insert(schema.freelancerSkills).values(pick.map((s) => ({ userId: fl.id, skillId: s.id }))).onConflictDoNothing();
    console.log(`Demo accounts: client@demo.test / freelancer@demo.test (password ${pw})`);
  }
  await importPaymentAccounts();
  console.log("Seed complete.");
}

main().then(() => pool.end()).catch((e) => { console.error(e); pool.end(); process.exit(1); });
