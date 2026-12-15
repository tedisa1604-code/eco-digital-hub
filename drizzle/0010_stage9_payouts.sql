ALTER TABLE "withdrawals" ADD COLUMN "payout_reference" varchar(100);--> statement-breakpoint
ALTER TABLE "withdrawals" ADD COLUMN "paid_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "withdrawals_freelancer_idx" ON "withdrawals" USING btree ("freelancer_id");--> statement-breakpoint
CREATE INDEX "withdrawals_status_idx" ON "withdrawals" USING btree ("status");