import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { handler, body, ok, requireUser, HttpError } from "@/lib/api";
import { freelancerProfileSchema } from "@/lib/validators";
import { assertNoPhone } from "@/lib/no-phone";
import { resolveSkillIds } from "@/lib/skills";

export const PUT = handler(async (req) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const input = await body(req, freelancerProfileSchema);
  await assertNoPhone({ title: input.title, headline: input.headline, bio: input.bio, experience: input.experience, education: input.education, certifications: input.certifications,
    serviceDescription: input.serviceDescription, skills: input.skills, languages: input.languages, portfolioUrl: input.portfolioUrl, linkedinUrl: input.linkedinUrl, otherLinks: input.otherLinks });
  await db.transaction(async (tx) => {
    const values = {
      title: input.title, bio: input.bio ?? null, experience: input.experience ?? null, education: input.education ?? null,
      languages: input.languages, hourlyRate: input.hourlyRate != null ? input.hourlyRate.toFixed(2) : null,
      rateCurrency: input.rateCurrency, availability: input.availability,
      ...Object.fromEntries(Object.entries({ yearsExperience: input.yearsExperience, employmentStatus: input.employmentStatus, workArrangement: input.workArrangement, certifications: input.certifications, serviceDescription: input.serviceDescription, headline: input.headline, portfolioUrl: input.portfolioUrl, linkedinUrl: input.linkedinUrl, otherLinks: input.otherLinks, searchVisible: input.searchVisible }).filter(([, v]) => v !== undefined)),
    };
    await tx.insert(schema.freelancerProfiles).values({ userId: user.id, ...values })
      .onConflictDoUpdate({ target: schema.freelancerProfiles.userId, set: values });
    const skillIds = await resolveSkillIds(tx, input.skills);
    await tx.delete(schema.freelancerSkills).where(eq(schema.freelancerSkills.userId, user.id));
    if (skillIds.length) await tx.insert(schema.freelancerSkills).values(skillIds.map((skillId) => ({ userId: user.id, skillId })));
    await tx.delete(schema.freelancerCategories).where(eq(schema.freelancerCategories.userId, user.id));
    if (input.categoryIds.length) await tx.insert(schema.freelancerCategories)
      .values(input.categoryIds.map((categoryId) => ({ userId: user.id, categoryId }))).onConflictDoNothing();
  });
  return ok({ ok: true });
});

/** Quick "open to work" switch: changes availability only and leaves the rest of the profile alone. */
export const PATCH = handler(async (req) => {
  const user = await requireUser({ roles: ["freelancer"] });
  const { availability } = await body(req, z.object({ availability: z.enum(schema.freelancerProfiles.availability.enumValues) }));
  const rows = await db.update(schema.freelancerProfiles).set({ availability }).where(eq(schema.freelancerProfiles.userId, user.id)).returning({ id: schema.freelancerProfiles.userId });
  if (!rows.length) throw new HttpError(404, "Not found");
  return ok({ availability });
});
