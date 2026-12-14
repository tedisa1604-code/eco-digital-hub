CREATE TABLE "payment_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"provider" varchar(80) NOT NULL,
	"kind" varchar(20) DEFAULT 'bank' NOT NULL,
	"account_name" varchar(160) NOT NULL,
	"account_number" varchar(60) NOT NULL,
	"currency" "currency" DEFAULT 'ETB' NOT NULL,
	"instructions" text,
	"logo_key" varchar(300),
	"logo_mime" varchar(100),
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stored_files" (
	"key" varchar(300) PRIMARY KEY NOT NULL,
	"data" "bytea" NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "payment_account_id" integer;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "payer_reference" varchar(100);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "proof_key" varchar(300);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "proof_name" varchar(200);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "proof_mime" varchar(100);--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "review_note" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "reviewed_by" uuid;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_payment_account_id_payment_accounts_id_fk" FOREIGN KEY ("payment_account_id") REFERENCES "public"."payment_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payments_manual_ref_uq" ON "payments" USING btree ("payment_account_id","payer_reference") WHERE "payments"."payer_reference" is not null and "payments"."status" <> 'failed';