import { z } from "zod";

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
const optText = (max: number) => z.string().trim().max(max).optional().or(z.literal("").transform(() => undefined));

export const passwordSchema = z.string().min(10, "At least 10 characters").max(128)
  .regex(/[a-z]/, "Include a lowercase letter").regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[0-9]/, "Include a number");

export const registerSchema = z.object({
  role: z.enum(["client", "freelancer"]),
  fullName: trimmed(2, 120),
  email: z.string().trim().toLowerCase().email().max(254),
  password: passwordSchema,
  phone: optText(32),
  country: optText(80),
  city: optText(80),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "You must accept the terms" }) }),
  marketingConsent: z.boolean().optional(),
});

export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(128) });
export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email() });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password: passwordSchema });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema });

export const CURRENCIES = ["ETB", "USD"] as const;
export const money = z.coerce.number().positive().max(100_000_000).multipleOf(0.01);

export const accountSchema = z.object({
  fullName: trimmed(2, 120), phone: optText(32), country: optText(80), city: optText(80),
  avatarUrl: z.string().url().max(500).optional().or(z.literal("").transform(() => undefined)),
});

export const clientProfileSchema = z.object({
  organization: optText(160),
  clientType: z.enum(["individual", "business", "organization", "ngo"]),
  hiringNeeds: optText(4000),
});

export const freelancerProfileSchema = z.object({
  title: trimmed(2, 140),
  bio: optText(5000),
  experience: optText(5000),
  education: optText(3000),
  languages: z.array(trimmed(1, 40)).max(15).default([]),
  hourlyRate: money.optional(),
  rateCurrency: z.enum(CURRENCIES),
  availability: z.enum(["full_time", "part_time", "as_needed", "unavailable"]),
  skills: z.array(trimmed(1, 80)).max(30).default([]),
  categoryIds: z.array(z.number().int().positive()).max(10).default([]),
});

export const portfolioSchema = z.object({
  title: trimmed(2, 140), description: optText(3000),
  url: z.string().url().max(500).optional().or(z.literal("").transform(() => undefined)),
});

export const jobSchema = z.object({
  title: trimmed(5, 160),
  description: trimmed(30, 20000),
  categoryId: z.coerce.number().int().positive(),
  skills: z.array(trimmed(1, 80)).min(1, "Add at least one skill").max(15),
  projectType: z.enum(["fixed", "hourly"]),
  budgetMin: z.coerce.number().min(0).max(100_000_000),
  budgetMax: z.coerce.number().positive().max(100_000_000),
  currency: z.enum(CURRENCIES),
  experienceLevel: z.enum(["entry", "intermediate", "expert"]),
  duration: z.enum(["lt_1_month", "1_3_months", "3_6_months", "gt_6_months"]),
  expectedDeliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("").transform(() => undefined)),
  freelancersNeeded: z.coerce.number().int().min(1).max(50).default(1),
  screeningQuestions: z.array(trimmed(3, 300)).max(5).default([]),
  publish: z.boolean().default(false),
}).refine((j) => j.budgetMax >= j.budgetMin, { message: "Maximum budget must be at least the minimum", path: ["budgetMax"] });

export const jobStatusSchema = z.object({ status: z.enum(["open", "paused", "closed"]) });

export const proposalSchema = z.object({
  coverLetter: trimmed(50, 8000),
  bidAmount: money,
  deliveryDays: z.coerce.number().int().min(1).max(730),
  answers: z.array(z.string().trim().max(3000)).max(5).default([]),
  portfolioIds: z.array(z.string().uuid()).max(5).default([]),
});

export const proposalEditSchema = proposalSchema.partial();

export const clientProposalActionSchema = z.object({
  status: z.enum(["shortlisted", "interviewing", "rejected"]),
});

export const jobQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  category: z.coerce.number().int().positive().optional(),
  type: z.enum(["fixed", "hourly"]).optional(),
  experience: z.enum(["entry", "intermediate", "expert"]).optional(),
  duration: z.enum(["lt_1_month", "1_3_months", "3_6_months", "gt_6_months"]).optional(),
  currency: z.enum(CURRENCIES).optional(),
  minBudget: z.coerce.number().min(0).optional(),
  maxBudget: z.coerce.number().min(0).optional(),
  country: z.string().trim().max(80).optional(),
  sort: z.enum(["newest", "budget_high", "budget_low"]).default("newest"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const freelancerQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  skill: z.string().trim().max(80).optional(),
  category: z.coerce.number().int().positive().optional(),
  minRate: z.coerce.number().min(0).optional(),
  maxRate: z.coerce.number().min(0).optional(),
  currency: z.enum(CURRENCIES).optional(),
  country: z.string().trim().max(80).optional(),
  sort: z.enum(["relevance", "rate_low", "rate_high", "newest"]).default("relevance"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const LABELS = {
  experience: { entry: "Entry level", intermediate: "Intermediate", expert: "Expert" },
  duration: { lt_1_month: "Less than 1 month", "1_3_months": "1–3 months", "3_6_months": "3–6 months", gt_6_months: "More than 6 months" },
  projectType: { fixed: "Fixed price", hourly: "Hourly" },
  availability: { full_time: "Full time", part_time: "Part time", as_needed: "As needed", unavailable: "Not available" },
  clientType: { individual: "Individual", business: "Business", organization: "Organization", ngo: "NGO" },
  proposalStatus: {
    submitted: "Submitted", viewed: "Viewed", shortlisted: "Shortlisted", interviewing: "Interviewing",
    accepted: "Accepted", rejected: "Rejected", withdrawn: "Withdrawn",
  },
  jobStatus: { draft: "Draft", open: "Open", paused: "Paused", closed: "Closed" },
} as const;

export const formatMoney = (amount: string | number | null | undefined, currency: string) =>
  amount == null ? "—" : `${currency === "USD" ? "$" : "ETB "}${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
