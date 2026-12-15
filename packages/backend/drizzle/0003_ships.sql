CREATE TYPE "public"."navigation_state" AS ENUM('STATIONED', 'IN_TRANSIT');--> statement-breakpoint
CREATE TYPE "public"."ship_type" AS ENUM('TRANSPORT', 'SCOUT', 'COLONY');--> statement-breakpoint
CREATE TABLE "ships" (
	"game_id" integer NOT NULL,
	"id" uuid NOT NULL,
	"owner_player_id" uuid NOT NULL,
	"type" "ship_type" NOT NULL,
	"navigation" "navigation_state" NOT NULL,
	"at_star_id" text,
	"at_planet_id" text,
	"origin_star_id" text,
	"origin_planet_id" text,
	"destination_star_id" text,
	"destination_planet_id" text,
	CONSTRAINT "ships_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "ships_navigation_bodies" CHECK (
      case "ships"."navigation"
        when 'STATIONED' then num_nonnulls("ships"."at_star_id", "ships"."at_planet_id") = 1
          and num_nonnulls("ships"."origin_star_id", "ships"."origin_planet_id", "ships"."destination_star_id", "ships"."destination_planet_id") = 0
        when 'IN_TRANSIT' then num_nonnulls("ships"."at_star_id", "ships"."at_planet_id") = 0
          and num_nonnulls("ships"."origin_star_id", "ships"."origin_planet_id") = 1
          and num_nonnulls("ships"."destination_star_id", "ships"."destination_planet_id") = 1
        else false
      end)
);
--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_owner_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","owner_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_at_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","at_star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_at_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","at_planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_origin_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","origin_star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_origin_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","origin_planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_destination_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","destination_star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_destination_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","destination_planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE no action ON UPDATE no action;