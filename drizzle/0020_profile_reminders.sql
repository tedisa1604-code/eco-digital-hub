ALTER TABLE "users" ADD COLUMN "profile_reminders" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "profile_reminded_at" timestamp with time zone;