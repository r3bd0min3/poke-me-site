CREATE TABLE "site_comments" (
	"id" text PRIMARY KEY NOT NULL,
	"site_owner_id" text NOT NULL,
	"author_id" text NOT NULL,
	"text" text NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "show_poke_count" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "comments_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "site_comments" ADD CONSTRAINT "site_comments_site_owner_id_users_id_fk" FOREIGN KEY ("site_owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_comments" ADD CONSTRAINT "site_comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "site_comments_owner_created_idx" ON "site_comments" USING btree ("site_owner_id","created_at");--> statement-breakpoint
CREATE INDEX "site_comments_author_idx" ON "site_comments" USING btree ("author_id");