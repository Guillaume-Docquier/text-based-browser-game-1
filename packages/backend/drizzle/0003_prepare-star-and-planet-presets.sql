CREATE TYPE "public"."planet_preset" AS ENUM('NONE', 'HOME', 'MERCURY', 'VENUS', 'EARTH', 'MARS', 'JUPITER', 'SATURN', 'URANUS', 'NEPTUNE');--> statement-breakpoint
CREATE TYPE "public"."star_preset" AS ENUM('NONE', 'SOL');--> statement-breakpoint
ALTER TABLE "planets" ALTER COLUMN "preset" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "planets" ALTER COLUMN "preset" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "stars" ALTER COLUMN "preset" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "stars" ALTER COLUMN "preset" DROP DEFAULT;