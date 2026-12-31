import { z } from "zod";

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
/** Optional field that can be cleared: absent = leave unchanged, "" = clear (null). */
const clearable = (max: number) => z.string().trim().max(max).transform((v) => v || null).optional();
const clearableUrl = z.string().trim().max(300).refine((v) => v === "" || /^https:\/\/[^\s<>"]+\.[^\s<>"]+$/i.test(v), { message: "Enter a valid link starting with https://" })
  .transform((v) => v || null).optional();
/** A web link: only http(s), so a stored link can never run script when clicked. */
const webUrl = (max: number) => z.string().trim().max(max).refine((v) => /^https?:\/\/[^\s<>"]+$/i.test(v) && URL.canParse(v), { message: "Enter a valid link starting with https://" });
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
  acceptTerms: z.literal(true, { error: "You must accept the terms" }),
  marketingConsent: z.boolean().optional(),
  ref: z.string().max(40).optional(), // invite code from the sign-up link
});

export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(128), remember: z.boolean().optional() });
export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email() });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password: passwordSchema });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema });

export const CURRENCIES = ["ETB", "USD"] as const;
export const money = z.coerce.number().positive().max(100_000_000).multipleOf(0.01);

export const accountSchema = z.object({
  fullName: trimmed(2, 120), phone: optText(32), country: optText(80), city: optText(80),
  region: clearable(80), address: clearable(200),
  gender: z.enum(["female", "male", "other", "prefer_not"]).or(z.literal("").transform(() => null)).optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => { const y = (Date.now() - Date.parse(d)) / 31_557_600_000; return y >= 16 && y <= 110; }, { message: "Enter a valid date of birth (16 or older)" })
    .or(z.literal("").transform(() => null)).optional(),
  avatarUrl: webUrl(500).optional().or(z.literal("").transform(() => undefined)),
});

export const clientProfileSchema = z.object({
  organization: optText(160),
  clientType: z.enum(["individual", "company", "startup", "ngo", "government", "organization", "business", "other"]),
  hiringNeeds: optText(4000),
  industry: clearable(120), website: clearableUrl, description: clearable(4000), contactPerson: clearable(120),
  orgSize: z.enum(["1", "2_10", "11_50", "51_200", "201_1000", "1000_plus"]).or(z.literal("").transform(() => null)).optional(),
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
  yearsExperience: z.coerce.number().int().min(0).max(60).or(z.literal("").transform(() => null)).optional(),
  employmentStatus: z.enum(["freelancer", "employed", "self_employed", "student", "unemployed"]).or(z.literal("").transform(() => null)).optional(),
  workArrangement: z.enum(["remote", "onsite", "hybrid"]).or(z.literal("").transform(() => null)).optional(),
  certifications: clearable(3000), serviceDescription: clearable(4000), headline: clearable(220),
  portfolioUrl: clearableUrl, linkedinUrl: clearableUrl,
  otherLinks: z.array(z.string().trim().max(300).regex(/^https:\/\/[^\s<>"]+\.[^\s<>"]+$/i, "Enter a valid link starting with https://")).max(5).optional(),
  searchVisible: z.boolean().optional(),
});

export const portfolioSchema = z.object({
  title: trimmed(2, 140), description: optText(3000),
  url: webUrl(500).optional().or(z.literal("").transform(() => undefined)),
});

/** Today's date (YYYY-MM-DD) in Ethiopia, where the marketplace's dates are set. */
export const addisToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(new Date());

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
  applicationDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => d >= addisToday(), { message: "The application deadline can't be in the past" })
    .optional().or(z.literal("").transform(() => undefined)),
  freelancersNeeded: z.coerce.number().int().min(1).max(50).default(1),
  screeningQuestions: z.array(trimmed(3, 300)).max(5).default([]),
  publish: z.boolean().default(false),
  workArrangement: z.enum(["remote", "onsite", "hybrid"]).default("remote"),
  workCity: z.string().trim().max(80).optional().or(z.literal("").transform(() => undefined)),
  workCountry: z.string().trim().max(80).optional().or(z.literal("").transform(() => undefined)),
}).refine((j) => j.budgetMax >= j.budgetMin, { message: "Maximum budget must be at least the minimum", path: ["budgetMax"] })
  .refine((j) => !j.applicationDeadline || !j.expectedDeliveryDate || j.applicationDeadline <= j.expectedDeliveryDate,
    { message: "The application deadline must be before the delivery date", path: ["applicationDeadline"] })
  .refine((j) => j.workArrangement === "remote" || (!!j.workCity && !!j.workCountry), { message: "Add the city and country where the work happens", path: ["workCity"] });

export const serviceSchema = z.object({
  title: trimmed(5, 120), description: trimmed(30, 5000), categoryId: z.coerce.number().int().positive(),
  price: money, currency: z.enum(CURRENCIES), deliveryDays: z.coerce.number().int().min(1).max(365), revisions: z.coerce.number().int().min(0).max(20),
});
export const serviceOrderSchema = z.object({ brief: trimmed(20, 5000), price: money, currency: z.enum(CURRENCIES) });
export const serviceQuerySchema = z.object({
  q: z.string().trim().max(200).optional(), category: z.coerce.number().int().positive().optional(),
  sort: z.enum(["newest", "price_low", "price_high"]).default("newest"), page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const jobStatusSchema = z.object({ status: z.enum(["open", "paused", "closed", "cancelled"]) });

export const proposalSchema = z.object({
  coverLetter: trimmed(50, 8000),
  bidAmount: money,
  deliveryDays: z.coerce.number().int().min(1).max(730),
  answers: z.array(z.string().trim().max(3000)).max(5).default([]),
  portfolioIds: z.array(z.string().uuid()).max(5).default([]),
  asAgency: z.boolean().default(false),
});

// Built without defaults: an edit that leaves a field out must keep it, not reset it to [] or false.
export const proposalEditSchema = z.object({
  coverLetter: trimmed(50, 8000).optional(),
  bidAmount: money.optional(),
  deliveryDays: z.coerce.number().int().min(1).max(730).optional(),
  answers: z.array(z.string().trim().max(3000)).max(5).optional(),
  portfolioIds: z.array(z.string().uuid()).max(5).optional(),
});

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
  skill: z.string().trim().max(80).optional(),
  work: z.enum(["remote", "onsite", "hybrid"]).optional(),
  city: z.string().trim().max(80).optional(),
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

/** A budget range for display: one amount when both ends are equal, and the currency only once ("ETB 50,000–69,000"). */
export const formatBudget = (min: string | number, max: string | number, currency: string) =>
  Number(min) === Number(max) ? formatMoney(max, currency) : `${formatMoney(min, currency)}–${formatMoney(max, currency).replace(/^(ETB |\$)/, "")}`;

/* ---------- Stage 2: contracts, messaging, reviews, disputes, support ---------- */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("").transform(() => undefined));

export const hireSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(8000).optional(),
  paymentType: z.enum(["fixed", "hourly", "milestone"]),
  amount: money,
  weeklyHourLimit: z.coerce.number().int().min(1).max(80).optional(),
  startDate: isoDate,
  deadline: isoDate,
  deliverables: z.string().trim().max(5000).optional(),
  terms: z.string().trim().max(10000).optional(),
  milestones: z.array(z.object({ title: z.string().trim().min(2).max(160), amount: money, dueDate: isoDate })).max(20).default([]),
}).superRefine((v, ctx) => {
  if (v.paymentType === "milestone") {
    if (!v.milestones.length) ctx.addIssue({ code: "custom", path: ["milestones"], message: "Add at least one milestone" });
    const sum = Math.round(v.milestones.reduce((s, m) => s + m.amount, 0) * 100);
    if (v.milestones.length && sum !== Math.round(v.amount * 100))
      ctx.addIssue({ code: "custom", path: ["milestones"], message: "Milestone amounts must add up to the contract amount" });
  }
  if (v.paymentType === "hourly" && !v.weeklyHourLimit) ctx.addIssue({ code: "custom", path: ["weeklyHourLimit"], message: "Set a weekly hour limit" });
  if (v.startDate && v.deadline && v.deadline < v.startDate) ctx.addIssue({ code: "custom", path: ["deadline"], message: "Deadline must be after the start date" });
});

export const respondSchema = z.object({ accept: z.boolean(), reason: z.string().trim().max(2000).optional() });
export const submissionReviewSchema = z.object({ approve: z.boolean(), feedback: z.string().trim().max(5000).optional() })
  .refine((v) => v.approve || (v.feedback && v.feedback.length >= 5), { message: "Explain what needs to change", path: ["feedback"] });
export const cancelSchema = z.object({ reason: z.string().trim().min(5).max(2000) });
export const disputeSchema = z.object({ reason: z.string().trim().min(20).max(5000) });
export const disputeResolveSchema = z.object({
  status: z.enum(["under_review", "resolved", "closed"]),
  resolution: z.string().trim().max(5000).optional(),
  contractOutcome: z.enum(["active", "completed", "cancelled"]).optional(),
}).refine((v) => v.status === "under_review" || (v.resolution && v.resolution.length >= 5 && v.contractOutcome), {
  message: "A resolution note and contract outcome are required", path: ["resolution"] });

const star = z.coerce.number().int().min(1).max(5);
export const reviewSchema = z.object({
  rating: star, professionalism: star, communication: star, quality: star, onTime: star,
  comment: z.string().trim().max(3000).optional(),
  /** Private feedback, seen only by administrators. */
  privateScore: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().min(0).max(10).optional()),
  privateNote: z.string().trim().max(1000).optional(),
});
export const reviewReplySchema = z.object({ reply: z.string().trim().min(2).max(1000) });
export const reportSchema = z.object({ reason: z.string().trim().min(5).max(1000) });
export const ticketSchema = z.object({ subject: z.string().trim().min(3).max(200), body: z.string().trim().min(10).max(5000) });
export const ticketReplySchema = z.object({ status: z.enum(["open", "in_progress", "resolved", "closed"]), reply: z.string().trim().max(5000).optional() });
export const startConversationSchema = z.object({
  freelancerId: z.string().uuid(), jobId: z.string().uuid().optional(), body: z.string().trim().min(1).max(5000),
});

export const CONTRACT_LABELS = {
  status: { pending_acceptance: "Pending acceptance", active: "Active", submitted_for_review: "Submitted for review",
    revision_requested: "Revision requested", completed: "Completed", cancelled: "Cancelled", disputed: "Disputed" },
  paymentType: { fixed: "Fixed price", hourly: "Hourly", milestone: "Milestones" },
  milestone: { pending: "Pending", funded: "Funded", submitted: "Submitted", approved: "Approved", paid: "Paid" },
  dispute: { open: "Open", under_review: "Under review", resolved: "Resolved", closed: "Closed" },
  ticket: { open: "Open", in_progress: "In progress", resolved: "Resolved", closed: "Closed" },
} as const;

/** Agency profile (create and edit). */
export const agencyInput = z.object({
  name: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(160).optional().or(z.literal("").transform(() => undefined)),
  description: z.string().trim().max(5000).optional().or(z.literal("").transform(() => undefined)),
  website: z.string().trim().url().max(300).refine((u) => u.startsWith("https://") || u.startsWith("http://")).optional().or(z.literal("").transform(() => undefined)),
  country: z.string().trim().max(80).optional().or(z.literal("").transform(() => undefined)),
  city: z.string().trim().max(80).optional().or(z.literal("").transform(() => undefined)),
});

/* ---------- Hourly work diary ---------- */
const diaryDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Enter a valid date" });
export const timeEntrySchema = z.object({
  workDate: diaryDate,
  hours: z.coerce.number().min(0.25).max(24).refine((h) => Math.abs(h * 4 - Math.round(h * 4)) < 1e-9, { error: "Use steps of a quarter hour (0.25)" }),
  memo: z.string().trim().min(3).max(500),
});
export const timeEntryEditSchema = timeEntrySchema.partial();
export const timerSchema = z.object({ action: z.enum(["start", "stop", "discard"]), memo: z.string().trim().max(500).optional() });

/* ---------- Phone and ID verification ---------- */
export const phoneStartSchema = z.object({ phone: z.string().trim().min(6).max(32) });
export const phoneCodeSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, { error: "Enter the 6-digit code" }) });
export const ID_DOC_TYPES = ["national_id", "kebele_id", "passport", "driving_licence"] as const;
export const idDecisionSchema = z.object({ approve: z.boolean(), reason: z.string().trim().max(500).optional() });
