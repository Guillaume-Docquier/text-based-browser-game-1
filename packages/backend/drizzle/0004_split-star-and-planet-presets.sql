ALTER TABLE "planets" ALTER COLUMN "preset" SET DEFAULT 'NONE'::"public"."planet_preset";--> statement-breakpoint
ALTER TABLE "planets" ALTER COLUMN "preset" SET DATA TYPE "public"."planet_preset" USING "preset"::"public"."planet_preset";--> statement-breakpoint
ALTER TABLE "stars" ALTER COLUMN "preset" SET DEFAULT 'NONE'::"public"."star_preset";--> statement-breakpoint
ALTER TABLE "stars" ALTER COLUMN "preset" SET DATA TYPE "public"."star_preset" USING "preset"::"public"."star_preset";--> statement-breakpoint
DROP TYPE "public"."body_preset";