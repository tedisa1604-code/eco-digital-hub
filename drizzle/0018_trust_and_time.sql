ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_verified_number" varchar(32);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "id_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "reply" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "replied_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "private_score" smallint;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "private_note" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_private_chk" CHECK ("private_score" IS NULL OR "private_score" BETWEEN 0 AND 10);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "time_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "contract_id" uuid NOT NULL REFERENCES "contracts"("id") ON DELETE cascade,
  "freelancer_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "work_date" date NOT NULL,
  "minutes" integer NOT NULL,
  "memo" varchar(500) NOT NULL,
  "source" varchar(10) DEFAULT 'manual' NOT NULL,
  "submission_id" uuid REFERENCES "work_submissions"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "time_entries_minutes_chk" CHECK ("minutes" BETWEEN 1 AND 1440)
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "time_entries_contract_idx" ON "time_entries" ("contract_id", "work_date");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "time_timers" (
  "contract_id" uuid NOT NULL REFERENCES "contracts"("id") ON DELETE cascade,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "started_at" timestamp with time zone NOT NULL,
  "memo" varchar(500),
  CONSTRAINT "time_timers_contract_id_user_id_pk" PRIMARY KEY ("contract_id", "user_id")
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "phone_codes" (
  "user_id" uuid PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "phone" varchar(32) NOT NULL,
  "code_hash" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "attempts" smallint DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "id_verifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "doc_type" varchar(30) NOT NULL,
  "name_on_doc" varchar(120) NOT NULL,
  "status" "verification_status" DEFAULT 'pending' NOT NULL,
  "front_key" text, "front_mime" varchar(60),
  "back_key" text, "back_mime" varchar(60),
  "selfie_key" text, "selfie_mime" varchar(60),
  "reject_reason" text,
  "reviewed_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "reviewed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idv_status_idx" ON "id_verifications" ("status", "created_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idv_one_pending_uq" ON "id_verifications" ("user_id") WHERE status = 'pending';
