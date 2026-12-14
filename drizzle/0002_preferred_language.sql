CREATE TYPE "public"."language" AS ENUM('en', 'am', 'ti');--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "preferred_language" "language";