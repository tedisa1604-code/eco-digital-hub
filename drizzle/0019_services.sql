CREATE TABLE "services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"freelancer_id" uuid NOT NULL,
	"category_id" integer NOT NULL,
	"title" varchar(120) NOT NULL,
	"description" text NOT NULL,
	"price" numeric(14, 2) NOT NULL,
	"currency" "currency" NOT NULL,
	"delivery_days" smallint NOT NULL,
	"revisions" smallint DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"removed_by_admin" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "services_price_chk" CHECK ("services"."price" > 0),
	CONSTRAINT "services_days_chk" CHECK ("services"."delivery_days" between 1 and 365)
);
--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "service_id" uuid;--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "revisions" smallint;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_freelancer_id_users_id_fk" FOREIGN KEY ("freelancer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "services_fl_idx" ON "services" USING btree ("freelancer_id");--> statement-breakpoint
CREATE INDEX "services_cat_idx" ON "services" USING btree ("category_id","is_active");--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contracts_service_pending_uq" ON "contracts" USING btree ("client_id","service_id") WHERE "contracts"."status" = 'pending_acceptance';
