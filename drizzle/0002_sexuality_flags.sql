ALTER TABLE "sites" ADD COLUMN "sexuality_flag" text DEFAULT 'rainbow' NOT NULL;--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "show_sexuality_flag" boolean DEFAULT true NOT NULL;