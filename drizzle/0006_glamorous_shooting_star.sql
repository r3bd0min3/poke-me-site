CREATE TABLE "user_badges" (
	"user_id" text NOT NULL,
	"badge_id" text NOT NULL,
	"earned_at" bigint NOT NULL,
	CONSTRAINT "user_badges_user_id_badge_id_pk" PRIMARY KEY("user_id","badge_id")
);
--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "display_badges" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_badges_badge_idx" ON "user_badges" USING btree ("badge_id");
--> statement-breakpoint
INSERT INTO "user_badges" ("user_id", "badge_id", "earned_at")
SELECT "id", 'beta-tester', "created_at" FROM "users"
ON CONFLICT ("user_id", "badge_id") DO NOTHING;
--> statement-breakpoint
UPDATE "sites" SET "display_badges" = '["beta-tester"]'::jsonb;