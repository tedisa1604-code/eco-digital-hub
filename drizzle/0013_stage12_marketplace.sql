CREATE TYPE "public"."work_arrangement" AS ENUM('remote', 'onsite', 'hybrid');--> statement-breakpoint
ALTER TABLE "interviews" ADD COLUMN "duration_minutes" smallint DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "interviews" ADD COLUMN "meeting_type" varchar(20) DEFAULT 'video' NOT NULL;--> statement-breakpoint
ALTER TABLE "interviews" ADD COLUMN "meeting_details" varchar(500);--> statement-breakpoint
ALTER TABLE "interviews" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "interviews" ADD COLUMN "response" varchar(20) DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "interviews" ADD COLUMN "response_note" varchar(500);--> statement-breakpoint
ALTER TABLE "interviews" ADD COLUMN "reminder_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "work_arrangement" "work_arrangement" DEFAULT 'remote' NOT NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "work_city" varchar(80);--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "work_country" varchar(80);--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "featured_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "interviews_proposal_idx" ON "interviews" USING btree ("proposal_id");--> statement-breakpoint
CREATE INDEX "interviews_time_idx" ON "interviews" USING btree ("scheduled_at");--> statement-breakpoint
CREATE INDEX "jobs_featured_idx" ON "jobs" USING btree ("featured_until");