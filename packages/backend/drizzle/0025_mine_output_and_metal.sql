CREATE TYPE "public"."item_type" AS ENUM('METAL');--> statement-breakpoint
CREATE TYPE "public"."pile" AS ENUM('DROP_OFF', 'PICKUP');--> statement-breakpoint
ALTER TYPE "public"."building_type" ADD VALUE 'MINE';--> statement-breakpoint
CREATE TABLE "items" (
	"game_id" integer NOT NULL,
	"id" text NOT NULL,
	"type" "item_type" NOT NULL,
	"producer_player_id" uuid NOT NULL,
	"produced_turn" integer NOT NULL,
	"origin_planet_id" text NOT NULL,
	"origin_site" integer NOT NULL,
	"planet_id" text,
	"star_id" text,
	"pile" "pile" NOT NULL,
	CONSTRAINT "items_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "items_one_stockpile_location" CHECK (num_nonnulls("items"."planet_id","items"."star_id")=1 AND ("items"."star_id" IS NULL OR ("items"."star_id"='sun' AND "items"."pile"='DROP_OFF')))
);
--> statement-breakpoint
ALTER TABLE "buildings" ADD COLUMN "mine_output" "pile";--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_producer_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","producer_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_origin_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","origin_planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE cascade ON UPDATE no action;