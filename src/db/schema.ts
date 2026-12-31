import { sql } from "drizzle-orm";
import {
  pgTable, pgEnum, uuid, text, varchar, integer, boolean, timestamp, date, numeric,
  jsonb, primaryKey, uniqueIndex, index, smallint, serial, check, customType,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

/* ---------- Enums ---------- */
export const roleEnum = pgEnum("role", ["client", "freelancer", "admin", "moderator"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended", "deactivated"]);
export const currencyEnum = pgEnum("currency", ["ETB", "USD"]);
export const clientTypeEnum = pgEnum("client_type", ["individual", "business", "organization", "ngo", "company", "startup", "government", "other"]);
export const availabilityEnum = pgEnum("availability", ["full_time", "part_time", "as_needed", "unavailable"]);
export const projectTypeEnum = pgEnum("project_type", ["fixed", "hourly"]);
export const experienceEnum = pgEnum("experience_level", ["entry", "intermediate", "expert"]);
export const durationEnum = pgEnum("project_duration", ["lt_1_month", "1_3_months", "3_6_months", "gt_6_months"]);
export const jobStatusEnum = pgEnum("job_status", ["draft", "open", "paused", "closed", "in_progress", "completed", "cancelled"]);
export const proposalStatusEnum = pgEnum("proposal_status", [
  "submitted", "viewed", "shortlisted", "interviewing", "accepted", "rejected", "withdrawn",
]);
export const invitationStatusEnum = pgEnum("invitation_status", ["pending", "accepted", "declined"]);
export const interviewStatusEnum = pgEnum("interview_status", ["scheduled", "completed", "cancelled"]);
export const paymentTypeEnum = pgEnum("payment_type", ["fixed", "hourly", "milestone"]);
export const contractStatusEnum = pgEnum("contract_status", [
  "pending_acceptance", "active", "submitted_for_review", "revision_requested", "completed", "cancelled", "disputed",
]);
export const milestoneStatusEnum = pgEnum("milestone_status", ["pending", "funded", "submitted", "approved", "paid"]);
export const submissionStatusEnum = pgEnum("submission_status", ["submitted", "approved", "revision_requested"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "completed", "failed", "refunded"]);
export const txnTypeEnum = pgEnum("transaction_type", ["charge", "refund", "payout", "fee"]);
export const withdrawalStatusEnum = pgEnum("withdrawal_status", ["requested", "approved", "rejected", "paid"]);
export const disputeStatusEnum = pgEnum("dispute_status", ["open", "under_review", "resolved", "closed"]);
export const verificationStatusEnum = pgEnum("verification_status", ["pending", "approved", "rejected"]);
export const ticketStatusEnum = pgEnum("ticket_status", ["open", "in_progress", "resolved", "closed"]);
export const languageEnum = pgEnum("language", ["en", "am", "ti", "om", "aa", "ar", "so"]);
export const authTokenTypeEnum = pgEnum("auth_token_type", ["email_verification", "password_reset"]);

const ts = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
};
const money = (name: string) => numeric(name, { precision: 14, scale: 2 });

/* ---------- Identity ---------- */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 254 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 32 }),
  country: varchar("country", { length: 80 }),
  city: varchar("city", { length: 80 }),
  region: varchar("region", { length: 80 }),
  address: varchar("address", { length: 200 }),
  gender: varchar("gender", { length: 20 }),
  dateOfBirth: date("date_of_birth"),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  avatarUrl: text("avatar_url"),
  avatarKey: text("avatar_key"),
  primaryRole: roleEnum("primary_role").notNull(),
  status: userStatusEnum("status").notNull().default("active"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  marketingConsent: boolean("marketing_consent").notNull().default(false),
  preferredLanguage: languageEnum("preferred_language"),
  /** Activity emails (proposals, contracts, payments). Account emails (verification, password reset) are always sent. */
  emailNotifications: boolean("email_notifications").notNull().default(true),
  /** Set when the address hard-bounced, was reported as spam or unsubscribed at the provider; activity emails stop. */
  emailSuppressedAt: timestamp("email_suppressed_at", { withTimezone: true }),
  emailSuppressedReason: varchar("email_suppressed_reason", { length: 40 }),
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  /** How many "finish your profile" reminders were sent (at most 2) and when the last one went out. */
  profileReminders: smallint("profile_reminders").notNull().default(0),
  profileRemindedAt: timestamp("profile_reminded_at", { withTimezone: true }),
  /** Personal invite code (created on first use) and who invited this person, if anyone. */
  /** Two-factor sign-in (authenticator app). Secrets are encrypted with a key derived from SESSION_SECRET; recovery codes are hashed. */
  totpSecret: text("totp_secret"),
  totpPendingSecret: text("totp_pending_secret"),
  totpEnabledAt: timestamp("totp_enabled_at", { withTimezone: true }),
  totpRecovery: jsonb("totp_recovery").$type<string[]>(),
  referralCode: varchar("referral_code", { length: 12 }).unique(),
  referredBy: uuid("referred_by"),
  /** Phone confirmed by an SMS code (or by an administrator who called it); the number confirmed is kept beside it. */
  phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
  phoneVerifiedNumber: varchar("phone_verified_number", { length: 32 }),
  /** Government ID checked by an administrator (see id_verifications). */
  idVerifiedAt: timestamp("id_verified_at", { withTimezone: true }),
  ...ts,
}, (t) => [index("users_referred_by_idx").on(t.referredBy), uniqueIndex("users_email_uq").on(sql`lower(${t.email})`), index("users_role_idx").on(t.primaryRole)]);

export const userRoles = pgTable("user_roles", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: roleEnum("role").notNull(),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.role] })]);

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  ip: varchar("ip", { length: 64 }),
  userAgent: text("user_agent"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const authTokens = pgTable("auth_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: authTokenTypeEnum("type").notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rateLimits = pgTable("rate_limits", {
  key: varchar("key", { length: 200 }).primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

/* ---------- Profiles ---------- */
export const clientProfiles = pgTable("client_profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  organization: varchar("organization", { length: 160 }),
  clientType: clientTypeEnum("client_type").notNull().default("individual"),
  hiringNeeds: text("hiring_needs"),
  industry: varchar("industry", { length: 120 }),
  website: varchar("website", { length: 300 }),
  orgSize: varchar("org_size", { length: 20 }),
  description: text("description"),
  contactPerson: varchar("contact_person", { length: 120 }),
  ...ts,
});

export const freelancerProfiles = pgTable("freelancer_profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 140 }),
  /** LinkedIn-style headline shown under the name and photo, e.g. "Data Analyst | Power BI | Helping NGOs measure impact". */
  headline: varchar("headline", { length: 220 }),
  bio: text("bio"),
  experience: text("experience"),
  education: text("education"),
  languages: text("languages").array().notNull().default(sql`'{}'::text[]`),
  hourlyRate: money("hourly_rate"),
  rateCurrency: currencyEnum("rate_currency").notNull().default("USD"),
  availability: availabilityEnum("availability").notNull().default("as_needed"),
  yearsExperience: smallint("years_experience"),
  employmentStatus: varchar("employment_status", { length: 30 }),
  certifications: text("certifications"),
  portfolioUrl: varchar("portfolio_url", { length: 300 }),
  linkedinUrl: varchar("linkedin_url", { length: 300 }),
  otherLinks: text("other_links").array().notNull().default(sql`'{}'::text[]`),
  workArrangement: varchar("work_arrangement", { length: 20 }),
  serviceDescription: text("service_description"),
  // Whether the public profile may appear in search engines and the sitemap.
  searchVisible: boolean("search_visible").notNull().default(true),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  ...ts,
}, (t) => [index("fp_rate_idx").on(t.hourlyRate)]);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  ...ts,
});

export const freelancerCategories = pgTable("freelancer_categories", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  categoryId: integer("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.categoryId] })]);

export const skills = pgTable("skills", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 80 }).notNull().unique(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
});

export const freelancerSkills = pgTable("freelancer_skills", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  skillId: integer("skill_id").notNull().references(() => skills.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.skillId] }), index("fs_skill_idx").on(t.skillId)]);

export const portfolios = pgTable("portfolios", {
  id: uuid("id").primaryKey().defaultRandom(),
  freelancerId: uuid("freelancer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 140 }).notNull(),
  description: text("description"),
  url: text("url"),
  ...ts,
}, (t) => [index("portfolios_fl_idx").on(t.freelancerId)]);

const fileCols = {
  storageKey: text("storage_key").notNull(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 120 }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
};

export const portfolioAttachments = pgTable("portfolio_attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  portfolioId: uuid("portfolio_id").notNull().references(() => portfolios.id, { onDelete: "cascade" }),
  ...fileCols,
});

/* ---------- Jobs ---------- */
export const workArrangementEnum = pgEnum("work_arrangement", ["remote", "onsite", "hybrid"]);

export const jobs = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  categoryId: integer("category_id").notNull().references(() => categories.id),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description").notNull(),
  projectType: projectTypeEnum("project_type").notNull(),
  budgetMin: money("budget_min").notNull(),
  budgetMax: money("budget_max").notNull(),
  currency: currencyEnum("currency").notNull(),
  experienceLevel: experienceEnum("experience_level").notNull(),
  duration: durationEnum("duration").notNull(),
  expectedDeliveryDate: date("expected_delivery_date"),
  applicationDeadline: date("application_deadline"),
  freelancersNeeded: smallint("freelancers_needed").notNull().default(1),
  screeningQuestions: jsonb("screening_questions").$type<string[]>().notNull().default([]),
  status: jobStatusEnum("status").notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  removedByAdmin: boolean("removed_by_admin").notNull().default(false),
  /** Where the work happens. On-site and hybrid jobs name a city and country. */
  workArrangement: workArrangementEnum("work_arrangement").notNull().default("remote"),
  workCity: varchar("work_city", { length: 80 }),
  workCountry: varchar("work_country", { length: 80 }),
  /** Admin-picked "Featured" until this time. */
  featuredUntil: timestamp("featured_until", { withTimezone: true }),
  ...ts,
}, (t) => [
  index("jobs_status_idx").on(t.status, t.publishedAt),
  index("jobs_featured_idx").on(t.featuredUntil),
  index("jobs_category_idx").on(t.categoryId),
  index("jobs_client_idx").on(t.clientId),
  index("jobs_search_idx").using("gin", sql`to_tsvector('english', ${t.title} || ' ' || ${t.description})`),
  check("jobs_budget_chk", sql`${t.budgetMin} >= 0 AND ${t.budgetMax} >= ${t.budgetMin}`),
  check("jobs_fl_needed_chk", sql`${t.freelancersNeeded} BETWEEN 1 AND 50`),
]);

export const jobSkills = pgTable("job_skills", {
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  skillId: integer("skill_id").notNull().references(() => skills.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.jobId, t.skillId] }), index("js_skill_idx").on(t.skillId)]);

export const jobAttachments = pgTable("job_attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  ...fileCols,
});

export const savedJobs = pgTable("saved_jobs", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.jobId] })]);

/* ---------- Proposals & hiring ---------- */
export const proposals = pgTable("proposals", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  freelancerId: uuid("freelancer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  coverLetter: text("cover_letter").notNull(),
  bidAmount: money("bid_amount").notNull(),
  currency: currencyEnum("currency").notNull(),
  deliveryDays: integer("delivery_days").notNull(),
  answers: jsonb("answers").$type<string[]>().notNull().default([]),
  portfolioIds: uuid("portfolio_ids").array().notNull().default(sql`'{}'::uuid[]`),
  /** Sent on behalf of an agency (by its owner or a manager). */
  agencyId: uuid("agency_id"),
  status: proposalStatusEnum("status").notNull().default("submitted"),
  viewedAt: timestamp("viewed_at", { withTimezone: true }),
  ...ts,
}, (t) => [
  uniqueIndex("proposals_job_fl_uq").on(t.jobId, t.freelancerId),
  index("proposals_fl_idx").on(t.freelancerId, t.status),
  check("proposals_bid_chk", sql`${t.bidAmount} > 0 AND ${t.deliveryDays} > 0`),
]);

export const proposalAttachments = pgTable("proposal_attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id").notNull().references(() => proposals.id, { onDelete: "cascade" }),
  ...fileCols,
});

export const invitations = pgTable("invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  clientId: uuid("client_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  freelancerId: uuid("freelancer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  message: text("message"),
  status: invitationStatusEnum("status").notNull().default("pending"),
  ...ts,
}, (t) => [uniqueIndex("invitations_uq").on(t.jobId, t.freelancerId)]);

export const shortlists = pgTable("shortlists", {
  clientId: uuid("client_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  freelancerId: uuid("freelancer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.clientId, t.freelancerId] })]);

export const interviews = pgTable("interviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id").notNull().references(() => proposals.id, { onDelete: "cascade" }),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  notes: text("notes"),
  status: interviewStatusEnum("status").notNull().default("scheduled"),
  durationMinutes: smallint("duration_minutes").notNull().default(30),
  /** How to meet: a video link (Google Meet, Zoom, Telegram…), a phone call, or in person at an address. */
  meetingType: varchar("meeting_type", { length: 20 }).notNull().default("video"),
  meetingDetails: varchar("meeting_details", { length: 500 }),
  createdBy: uuid("created_by").references(() => users.id),
  /** The freelancer's answer: pending, accepted, or declined (with a note). */
  response: varchar("response", { length: 20 }).notNull().default("pending"),
  responseNote: varchar("response_note", { length: 500 }),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
  ...ts,
}, (t) => [index("interviews_proposal_idx").on(t.proposalId), index("interviews_time_idx").on(t.scheduledAt)]);

/* ---------- Messaging ---------- */
export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
  clientId: uuid("client_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  freelancerId: uuid("freelancer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("conversations_uq").on(t.clientId, t.freelancerId, sql`coalesce(${t.jobId}, '00000000-0000-0000-0000-000000000000'::uuid)`),
  index("conv_fl_idx").on(t.freelancerId),
]);

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  senderId: uuid("sender_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  attachmentKey: text("attachment_key"),
  attachmentName: varchar("attachment_name", { length: 255 }),
  attachmentMime: varchar("attachment_mime", { length: 120 }),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("messages_conv_idx").on(t.conversationId, t.createdAt)]);

/* ---------- Contracts ---------- */
/** Ready-made services: a freelancer offers fixed work at a fixed price, and an order becomes a normal contract offer. */
export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  freelancerId: uuid("freelancer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  categoryId: integer("category_id").notNull().references(() => categories.id),
  title: varchar("title", { length: 120 }).notNull(),
  description: text("description").notNull(),
  price: money("price").notNull(),
  currency: currencyEnum("currency").notNull(),
  deliveryDays: smallint("delivery_days").notNull(),
  revisions: smallint("revisions").notNull().default(1),
  isActive: boolean("is_active").notNull().default(true),
  removedByAdmin: boolean("removed_by_admin").notNull().default(false),
  ...ts,
}, (t) => [index("services_fl_idx").on(t.freelancerId), index("services_cat_idx").on(t.categoryId, t.isActive),
  check("services_price_chk", sql`${t.price} > 0`), check("services_days_chk", sql`${t.deliveryDays} between 1 and 365`)]);

export const contracts = pgTable("contracts", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
  proposalId: uuid("proposal_id").references(() => proposals.id, { onDelete: "set null" }),
  /** Set when the contract started as an order of a ready-made service. */
  serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
  clientId: uuid("client_id").notNull().references(() => users.id),
  freelancerId: uuid("freelancer_id").notNull().references(() => users.id),
  /** Agency contract: the owner signs; assignedTo is the team member doing the work. */
  agencyId: uuid("agency_id"),
  assignedTo: uuid("assigned_to"),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description"),
  amount: money("amount").notNull(),
  currency: currencyEnum("currency").notNull(),
  paymentType: paymentTypeEnum("payment_type").notNull(),
  startDate: date("start_date"),
  deadline: date("deadline"),
  deliverables: text("deliverables"),
  terms: text("terms"),
  weeklyHourLimit: smallint("weekly_hour_limit"),
  /** Rounds of changes included (service orders). */
  revisions: smallint("revisions"),
  status: contractStatusEnum("status").notNull().default("pending_acceptance"),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  cancelledBy: uuid("cancelled_by").references(() => users.id),
  cancelReason: text("cancel_reason"),
  deadlineReminderSentAt: timestamp("deadline_reminder_sent_at", { withTimezone: true }),
  ...ts,
}, (t) => [
  index("contracts_client_idx").on(t.clientId, t.status), index("contracts_fl_idx").on(t.freelancerId, t.status),
  uniqueIndex("contracts_proposal_uq").on(t.proposalId),
  // One unanswered order per client and service.
  uniqueIndex("contracts_service_pending_uq").on(t.clientId, t.serviceId).where(sql`${t.status} = 'pending_acceptance'`),
  check("contracts_amount_chk", sql`${t.amount} > 0`),
]);

export const milestones = pgTable("milestones", {
  id: uuid("id").primaryKey().defaultRandom(),
  contractId: uuid("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 160 }).notNull(),
  amount: money("amount").notNull(),
  dueDate: date("due_date"),
  sortOrder: smallint("sort_order").notNull().default(0),
  status: milestoneStatusEnum("status").notNull().default("pending"),
  ...ts,
}, (t) => [index("milestones_contract_idx").on(t.contractId)]);

export const workSubmissions = pgTable("work_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  contractId: uuid("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  milestoneId: uuid("milestone_id").references(() => milestones.id, { onDelete: "set null" }),
  message: text("message").notNull(),
  hours: numeric("hours", { precision: 6, scale: 2 }),
  storageKey: text("storage_key"),
  fileName: varchar("file_name", { length: 255 }),
  mimeType: varchar("mime_type", { length: 120 }),
  status: submissionStatusEnum("status").notNull().default("submitted"),
  clientFeedback: text("client_feedback"),
  ...ts,
}, (t) => [index("ws_contract_idx").on(t.contractId)]);

export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  contractId: uuid("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  reviewerId: uuid("reviewer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  revieweeId: uuid("reviewee_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  rating: smallint("rating").notNull(),
  professionalism: smallint("professionalism").notNull(),
  communication: smallint("communication").notNull(),
  quality: smallint("quality").notNull(),
  onTime: smallint("on_time").notNull(),
  comment: text("comment"),
  reportedAt: timestamp("reported_at", { withTimezone: true }),
  reportReason: text("report_reason"),
  hidden: boolean("hidden").notNull().default(false),
  /** The reviewee's one public reply. */
  reply: text("reply"),
  repliedAt: timestamp("replied_at", { withTimezone: true }),
  /** Private feedback: only administrators see it. 0–10 "would you recommend"; feeds the Job Success Score. */
  privateScore: smallint("private_score"),
  privateNote: text("private_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("reviews_once_uq").on(t.contractId, t.reviewerId),
  index("reviews_reviewee_idx").on(t.revieweeId),
  check("reviews_private_chk", sql`${t.privateScore} IS NULL OR ${t.privateScore} BETWEEN 0 AND 10`),
  check("reviews_range_chk", sql`${t.rating} BETWEEN 1 AND 5 AND ${t.professionalism} BETWEEN 1 AND 5 AND ${t.communication} BETWEEN 1 AND 5 AND ${t.quality} BETWEEN 1 AND 5 AND ${t.onTime} BETWEEN 1 AND 5`),
]);

/* ---------- Money ---------- */
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  contractId: uuid("contract_id").references(() => contracts.id, { onDelete: "set null" }),
  milestoneId: uuid("milestone_id").references(() => milestones.id, { onDelete: "set null" }),
  payerId: uuid("payer_id").notNull().references(() => users.id),
  amount: money("amount").notNull(),
  currency: currencyEnum("currency").notNull(),
  provider: varchar("provider", { length: 40 }).notNull(),
  providerRef: varchar("provider_ref", { length: 200 }).unique(),
  // Only set to completed after the provider's own verify API confirms it — never by the client.
  status: paymentStatusEnum("status").notNull().default("pending"),
  checkoutUrl: text("checkout_url"),
  providerReference: varchar("provider_reference", { length: 200 }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  // Manual transfers (bank / Telebirr): the client uploads the receipt, an admin checks the account and approves.
  paymentAccountId: integer("payment_account_id").references(() => paymentAccounts.id, { onDelete: "set null" }),
  payerReference: varchar("payer_reference", { length: 100 }),
  proofKey: varchar("proof_key", { length: 300 }),
  proofName: varchar("proof_name", { length: 200 }),
  proofMime: varchar("proof_mime", { length: 100 }),
  reviewNote: text("review_note"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  // Recorded when the payment is confirmed, using the fees active at that moment.
  feePercent: numeric("fee_percent", { precision: 5, scale: 2 }),
  feeAmount: money("fee_amount"),
  freelancerNet: money("freelancer_net"),
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
  refundReference: varchar("refund_reference", { length: 100 }),
  refundNote: text("refund_note"),
  ...ts,
}, (t) => [index("payments_contract_idx").on(t.contractId),
  uniqueIndex("payments_manual_ref_uq").on(t.paymentAccountId, t.payerReference).where(sql`${t.payerReference} is not null and ${t.status} <> 'failed'`)]);

/** Accounts the platform receives manual payments into (bank accounts, Telebirr, etc.), managed by admins. */
export const paymentAccounts = pgTable("payment_accounts", {
  id: serial("id").primaryKey(),
  provider: varchar("provider", { length: 80 }).notNull(),
  kind: varchar("kind", { length: 20 }).notNull().default("bank"),
  accountName: varchar("account_name", { length: 160 }).notNull(),
  accountNumber: varchar("account_number", { length: 60 }).notNull(),
  currency: currencyEnum("currency").notNull().default("ETB"),
  instructions: text("instructions"),
  logoKey: varchar("logo_key", { length: 300 }),
  logoMime: varchar("logo_mime", { length: 100 }),
  sortOrder: smallint("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  ...ts,
});

/** Uploaded files kept in the database, for hosts without a persistent disk (Render free plan). */
export const storedFiles = pgTable("stored_files", {
  key: varchar("key", { length: 300 }).primaryKey(),
  data: bytea("data").notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const paymentTransactions = pgTable("payment_transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "set null" }),
  type: txnTypeEnum("type").notNull(),
  amount: money("amount").notNull(),
  currency: currencyEnum("currency").notNull(),
  provider: varchar("provider", { length: 40 }).notNull(),
  providerEventId: varchar("provider_event_id", { length: 200 }).notNull().unique(),
  rawPayload: jsonb("raw_payload"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const platformFees = pgTable("platform_fees", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  percent: numeric("percent", { precision: 5, scale: 2 }).notNull(),
  appliesTo: roleEnum("applies_to").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  ...ts,
}, (t) => [check("fee_pct_chk", sql`${t.percent} >= 0 AND ${t.percent} <= 50`)]);

export const withdrawals = pgTable("withdrawals", {
  id: uuid("id").primaryKey().defaultRandom(),
  freelancerId: uuid("freelancer_id").notNull().references(() => users.id),
  amount: money("amount").notNull(),
  currency: currencyEnum("currency").notNull(),
  method: varchar("method", { length: 40 }).notNull(),
  destination: text("destination").notNull(),
  status: withdrawalStatusEnum("status").notNull().default("requested"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  adminNote: text("admin_note"),
  /** The bank or Telebirr transaction reference of the payout, entered by the admin who sent it. */
  payoutReference: varchar("payout_reference", { length: 100 }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  ...ts,
}, (t) => [index("withdrawals_freelancer_idx").on(t.freelancerId), index("withdrawals_status_idx").on(t.status)]);

export const disputes = pgTable("disputes", {
  id: uuid("id").primaryKey().defaultRandom(),
  contractId: uuid("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  openedBy: uuid("opened_by").notNull().references(() => users.id),
  reason: text("reason").notNull(),
  status: disputeStatusEnum("status").notNull().default("open"),
  resolution: text("resolution"),
  resolvedBy: uuid("resolved_by").references(() => users.id),
  ...ts,
}, (t) => [
  uniqueIndex("disputes_one_open_uq").on(t.contractId).where(sql`${t.status} in ('open','under_review')`),
  index("disputes_status_idx").on(t.status),
]);

/* ---------- Platform ---------- */
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 60 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body"),
  link: text("link"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("notif_user_idx").on(t.userId, t.readAt)]);

/** Phone/browser push subscriptions (Web Push). One row per device; removed when the push service says it is gone. */
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: varchar("p256dh", { length: 200 }).notNull(),
  auth: varchar("auth", { length: 100 }).notNull(),
  userAgent: varchar("user_agent", { length: 300 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("push_user_idx").on(t.userId)]);

/** Reports of a user, job or message by a member. Handled by admins and moderators; every decision is kept. */
export const reportStatusEnum = pgEnum("report_status", ["open", "actioned", "dismissed"]);
export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  reporterId: uuid("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  targetType: varchar("target_type", { length: 20 }).notNull(), // user | job | message
  targetId: uuid("target_id").notNull(),
  /** The account the report is about (the user, the job's client, the message's sender) — for the moderation queue. */
  subjectUserId: uuid("subject_user_id").references(() => users.id, { onDelete: "set null" }),
  reason: varchar("reason", { length: 30 }).notNull(),
  details: text("details"),
  status: reportStatusEnum("status").notNull().default("open"),
  handledBy: uuid("handled_by").references(() => users.id),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  resolutionNote: text("resolution_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("reports_status_idx").on(t.status, t.createdAt),
  uniqueIndex("reports_open_once_uq").on(t.reporterId, t.targetType, t.targetId).where(sql`${t.status} = 'open'`)]);

/** A member who blocked another: neither can message the other. */
export const userBlocks = pgTable("user_blocks", {
  blockerId: uuid("blocker_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  blockedId: uuid("blocked_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] }), index("user_blocks_blocked_idx").on(t.blockedId)]);

/** Browsers/devices an account has signed in from, so a sign-in from a new one can be flagged. */
export const knownDevices = pgTable("known_devices", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  fingerprint: varchar("fingerprint", { length: 64 }).notNull(),
  label: varchar("label", { length: 120 }),
  firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.fingerprint] })]);

/* ---------- Agencies ---------- */
/** A team of freelancers under one name. Owned by a freelancer; contracts are signed by the owner and the work is assigned to members. */
export const agencies = pgTable("agencies", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  tagline: varchar("tagline", { length: 160 }),
  description: text("description"),
  website: varchar("website", { length: 300 }),
  country: varchar("country", { length: 80 }),
  city: varchar("city", { length: 80 }),
  /** Set by an admin after checking the agency is real (registration or a trade licence, and its team). */
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  ...ts,
});

export const agencyRoleEnum = pgEnum("agency_role", ["owner", "manager", "member"]);
export const agencyMemberStatusEnum = pgEnum("agency_member_status", ["invited", "active", "declined", "left", "removed"]);
export const agencyMembers = pgTable("agency_members", {
  agencyId: uuid("agency_id").notNull().references(() => agencies.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: agencyRoleEnum("role").notNull().default("member"),
  status: agencyMemberStatusEnum("status").notNull().default("invited"),
  invitedBy: uuid("invited_by").references(() => users.id),
  joinedAt: timestamp("joined_at", { withTimezone: true }),
  ...ts,
}, (t) => [primaryKey({ columns: [t.agencyId, t.userId] }), index("agency_members_user_idx").on(t.userId, t.status),
  // A freelancer can be an active member of only one agency at a time.
  uniqueIndex("agency_one_active_uq").on(t.userId).where(sql`${t.status} = 'active'`)]);

/** Daily view counts for freelancer profiles and jobs (owner's own visits and bots are not counted). */
export const entityViews = pgTable("entity_views", {
  entityType: varchar("entity_type", { length: 20 }).notNull(),
  entityId: uuid("entity_id").notNull(),
  day: date("day").notNull(),
  views: integer("views").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.entityType, t.entityId, t.day] })]);

/** One row per viewer, page and day so reloading a page does not inflate the count. Old rows are cleared daily. */
export const viewDedupe = pgTable("view_dedupe", {
  hash: varchar("hash", { length: 64 }).primaryKey(),
  day: date("day").notNull(),
}, (t) => [index("view_dedupe_day_idx").on(t.day)]);

/** Small server-side settings, e.g. the push signing keys generated on first use (never sent to browsers except the public key). */
export const appSettings = pgTable("app_settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verificationRecords = pgTable("verification_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 40 }).notNull(),
  status: verificationStatusEnum("status").notNull().default("pending"),
  notes: text("notes"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  ...ts,
});

export const supportTickets = pgTable("support_tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  subject: varchar("subject", { length: 200 }).notNull(),
  body: text("body").notNull(),
  status: ticketStatusEnum("status").notNull().default("open"),
  adminReply: text("admin_reply"),
  repliedBy: uuid("replied_by").references(() => users.id),
  ...ts,
});

/** Messages from the public Contact page (visitors don't need an account). */
export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 254 }).notNull(),
  subject: varchar("subject", { length: 200 }).notNull(),
  body: text("body").notNull(),
  language: languageEnum("language").notNull().default("en"),
  status: ticketStatusEnum("status").notNull().default("open"),
  ip: varchar("ip", { length: 64 }),
  ...ts,
}, (t) => [index("contact_messages_created_idx").on(t.createdAt)]);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 80 }).notNull(),
  entityType: varchar("entity_type", { length: 60 }),
  entityId: varchar("entity_id", { length: 80 }),
  meta: jsonb("meta"),
  ip: varchar("ip", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("audit_created_idx").on(t.createdAt), index("audit_actor_idx").on(t.actorId)]);

export const platformSettings = pgTable("platform_settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ---------- Hourly work diary ---------- */
/** Time a freelancer logged on an hourly contract. submissionId is set once the hours are sent to the client. */
export const timeEntries = pgTable("time_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  contractId: uuid("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  freelancerId: uuid("freelancer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  workDate: date("work_date").notNull(),
  minutes: integer("minutes").notNull(),
  memo: varchar("memo", { length: 500 }).notNull(),
  source: varchar("source", { length: 10 }).notNull().default("manual"),
  submissionId: uuid("submission_id").references(() => workSubmissions.id, { onDelete: "set null" }),
  ...ts,
}, (t) => [index("time_entries_contract_idx").on(t.contractId, t.workDate), check("time_entries_minutes_chk", sql`${t.minutes} BETWEEN 1 AND 1440`)]);

/** A running timer (at most one per person per contract). Stopping it turns it into a time entry. */
export const timeTimers = pgTable("time_timers", {
  contractId: uuid("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  memo: varchar("memo", { length: 500 }),
}, (t) => [primaryKey({ columns: [t.contractId, t.userId] })]);

/* ---------- Phone and ID verification ---------- */
export const phoneCodes = pgTable("phone_codes", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  phone: varchar("phone", { length: 32 }).notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  attempts: smallint("attempts").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** An ID check request. The pictures are private (administrators only) and deleted once a decision is made. */
export const idVerifications = pgTable("id_verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  docType: varchar("doc_type", { length: 30 }).notNull(),
  nameOnDoc: varchar("name_on_doc", { length: 120 }).notNull(),
  status: verificationStatusEnum("status").notNull().default("pending"),
  frontKey: text("front_key"), frontMime: varchar("front_mime", { length: 60 }),
  backKey: text("back_key"), backMime: varchar("back_mime", { length: 60 }),
  selfieKey: text("selfie_key"), selfieMime: varchar("selfie_mime", { length: 60 }),
  rejectReason: text("reject_reason"),
  reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  ...ts,
}, (t) => [index("idv_status_idx").on(t.status, t.createdAt), uniqueIndex("idv_one_pending_uq").on(t.userId).where(sql`status = 'pending'`)]);
