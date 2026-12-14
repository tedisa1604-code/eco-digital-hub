ALTER TYPE "public"."client_type" ADD VALUE 'company';--> statement-breakpoint
ALTER TYPE "public"."client_type" ADD VALUE 'startup';--> statement-breakpoint
ALTER TYPE "public"."client_type" ADD VALUE 'government';--> statement-breakpoint
ALTER TYPE "public"."client_type" ADD VALUE 'other';--> statement-breakpoint
ALTER TYPE "public"."job_status" ADD VALUE 'in_progress';--> statement-breakpoint
ALTER TYPE "public"."job_status" ADD VALUE 'completed';--> statement-breakpoint
ALTER TYPE "public"."job_status" ADD VALUE 'cancelled';--> statement-breakpoint
ALTER TABLE "client_profiles" ADD COLUMN "industry" varchar(120);--> statement-breakpoint
ALTER TABLE "client_profiles" ADD COLUMN "website" varchar(300);--> statement-breakpoint
ALTER TABLE "client_profiles" ADD COLUMN "org_size" varchar(20);--> statement-breakpoint
ALTER TABLE "client_profiles" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "client_profiles" ADD COLUMN "contact_person" varchar(120);--> statement-breakpoint
ALTER TABLE "freelancer_profiles" ADD COLUMN "years_experience" smallint;--> statement-breakpoint
ALTER TABLE "freelancer_profiles" ADD COLUMN "employment_status" varchar(30);--> statement-breakpoint
ALTER TABLE "freelancer_profiles" ADD COLUMN "certifications" text;--> statement-breakpoint
ALTER TABLE "freelancer_profiles" ADD COLUMN "portfolio_url" varchar(300);--> statement-breakpoint
ALTER TABLE "freelancer_profiles" ADD COLUMN "linkedin_url" varchar(300);--> statement-breakpoint
ALTER TABLE "freelancer_profiles" ADD COLUMN "other_links" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "freelancer_profiles" ADD COLUMN "work_arrangement" varchar(20);--> statement-breakpoint
ALTER TABLE "freelancer_profiles" ADD COLUMN "service_description" text;--> statement-breakpoint
ALTER TABLE "freelancer_profiles" ADD COLUMN "search_visible" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "application_deadline" date;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "fee_percent" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "fee_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "freelancer_net" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "refunded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "refund_reference" varchar(100);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "refund_note" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "region" varchar(80);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "address" varchar(200);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "gender" varchar(20);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "date_of_birth" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "deleted_at" timestamp with time zone;