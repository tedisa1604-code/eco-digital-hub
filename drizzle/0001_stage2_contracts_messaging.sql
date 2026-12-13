ALTER TABLE "contracts" ADD COLUMN "weekly_hour_limit" smallint;--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "cancelled_by" uuid;--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "cancel_reason" text;--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "deadline_reminder_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "attachment_mime" varchar(120);--> statement-breakpoint
ALTER TABLE "milestones" ADD COLUMN "sort_order" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD COLUMN "admin_reply" text;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD COLUMN "replied_by" uuid;--> statement-breakpoint
ALTER TABLE "work_submissions" ADD COLUMN "hours" numeric(6, 2);--> statement-breakpoint
ALTER TABLE "work_submissions" ADD COLUMN "mime_type" varchar(120);--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_cancelled_by_users_id_fk" FOREIGN KEY ("cancelled_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_replied_by_users_id_fk" FOREIGN KEY ("replied_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contracts_proposal_uq" ON "contracts" USING btree ("proposal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "disputes_one_open_uq" ON "disputes" USING btree ("contract_id") WHERE "disputes"."status" in ('open','under_review');--> statement-breakpoint
CREATE INDEX "disputes_status_idx" ON "disputes" USING btree ("status");--> statement-breakpoint
CREATE INDEX "milestones_contract_idx" ON "milestones" USING btree ("contract_id");--> statement-breakpoint
CREATE INDEX "ws_contract_idx" ON "work_submissions" USING btree ("contract_id");--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_amount_chk" CHECK ("contracts"."amount" > 0);