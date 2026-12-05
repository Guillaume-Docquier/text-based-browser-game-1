CREATE TYPE "public"."body_preset" AS ENUM('NONE', 'HOME', 'SOL', 'MERCURY', 'VENUS', 'EARTH', 'MARS', 'JUPITER', 'SATURN', 'URANUS', 'NEPTUNE');--> statement-breakpoint
ALTER TYPE "public"."planet_biome" ADD VALUE 'GAS' BEFORE 'OCEANIC';--> statement-breakpoint
ALTER TABLE "planets" ADD COLUMN "preset" "body_preset" DEFAULT 'NONE' NOT NULL;--> statement-breakpoint
ALTER TABLE "stars" ADD COLUMN "preset" "body_preset" DEFAULT 'NONE' NOT NULL;