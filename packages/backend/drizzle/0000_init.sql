CREATE TYPE "public"."building_type" AS ENUM('COMMAND_CENTER', 'TRADE_CENTER', 'SHIPYARD', 'MINE', 'REFINERY');--> statement-breakpoint
CREATE TYPE "public"."game_status" AS ENUM('WAITING_FOR_PLAYERS', 'READY_TO_START', 'IN_PROGRESS', 'ENDED');--> statement-breakpoint
CREATE TYPE "public"."navigation_state" AS ENUM('STATIONED', 'IN_TRANSIT');--> statement-breakpoint
CREATE TYPE "public"."order_type" AS ENUM('BUILD_STRUCTURE', 'BUILD_SHIP', 'MOVE_SHIP', 'TRANSFER_CARGO', 'DONATE_RESOURCE', 'CLAIM_PLANET', 'REFINE_RESOURCES');--> statement-breakpoint
CREATE TYPE "public"."planet_biome" AS ENUM('GAS', 'OCEANIC', 'METALLIC', 'FROZEN', 'VOLCANIC');--> statement-breakpoint
CREATE TYPE "public"."planet_preset" AS ENUM('NONE', 'HOME', 'MERCURY', 'VENUS', 'EARTH', 'MARS', 'JUPITER', 'SATURN', 'URANUS', 'NEPTUNE');--> statement-breakpoint
CREATE TYPE "public"."planet_size" AS ENUM('SMALL', 'MEDIUM', 'LARGE');--> statement-breakpoint
CREATE TYPE "public"."player_color" AS ENUM('TURQUOISE', 'RED', 'BLUE', 'TEAL', 'PURPLE', 'YELLOW', 'ORANGE', 'GREEN', 'LIGHT_PINK', 'VIOLET', 'LIGHT_GREY', 'DARK_GREEN', 'BROWN', 'LIGHT_GREEN', 'DARK_GREY', 'PINK');--> statement-breakpoint
CREATE TYPE "public"."resource_type" AS ENUM('METAL');--> statement-breakpoint
CREATE TYPE "public"."ship_type" AS ENUM('TRANSPORT', 'SCOUT', 'COLONY');--> statement-breakpoint
CREATE TYPE "public"."star_preset" AS ENUM('NONE', 'SOL');--> statement-breakpoint
CREATE TYPE "public"."turn_status" AS ENUM('COLLECTING_ACTIONS', 'AWAITING_PROCESSING', 'PROCESSING', 'COMPLETED');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_id" text NOT NULL,
	"email" text,
	"alias" text NOT NULL,
	"onboarded" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "buildings" (
	"game_id" integer NOT NULL,
	"id" uuid NOT NULL,
	"planet_id" uuid NOT NULL,
	"area" integer NOT NULL,
	"type" "building_type" NOT NULL,
	"details" jsonb NOT NULL,
	CONSTRAINT "buildings_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "buildings_planet_area_unique" UNIQUE("game_id","planet_id","area")
);
--> statement-breakpoint
CREATE TABLE "games" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "games_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"created_by_account_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"started_at" timestamp,
	"ended_at" timestamp,
	"status" "game_status" DEFAULT 'WAITING_FOR_PLAYERS' NOT NULL,
	"name" text NOT NULL,
	"nb_seats" integer NOT NULL,
	"turn_interval_seconds" integer NOT NULL,
	"map_generation_seed" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"game_id" integer NOT NULL,
	"id" uuid NOT NULL,
	"turn" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"type" "order_type" NOT NULL,
	"cost" integer NOT NULL,
	"details" jsonb NOT NULL,
	CONSTRAINT "orders_game_id_id_pk" PRIMARY KEY("game_id","id")
);
--> statement-breakpoint
CREATE TABLE "planets" (
	"game_id" integer NOT NULL,
	"star_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"owner_player_id" uuid,
	"name" varchar(36) NOT NULL,
	"preset" "planet_preset" NOT NULL,
	"coordinates" text NOT NULL,
	"x" double precision NOT NULL,
	"y" double precision NOT NULL,
	"biome" "planet_biome" NOT NULL,
	"size" "planet_size" NOT NULL,
	"metal_density" integer NOT NULL,
	"metal_deposit" integer NOT NULL,
	"area" integer NOT NULL,
	"area_min" integer NOT NULL,
	"area_max" integer NOT NULL,
	CONSTRAINT "planets_game_id_id_pk" PRIMARY KEY("game_id","id")
);
--> statement-breakpoint
CREATE TABLE "player_planet_observations" (
	"game_id" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"planet_id" uuid NOT NULL,
	"observed_turn" integer NOT NULL,
	"visible_at_observation" boolean NOT NULL,
	"name" varchar(36) NOT NULL,
	"preset" "planet_preset" NOT NULL,
	"owner_player_id" uuid,
	"biome" "planet_biome" NOT NULL,
	"area" integer NOT NULL,
	"metal_density" integer NOT NULL,
	"metal_deposit" integer NOT NULL,
	"buildings" jsonb NOT NULL,
	CONSTRAINT "player_planet_observations_game_id_player_id_planet_id_pk" PRIMARY KEY("game_id","player_id","planet_id")
);
--> statement-breakpoint
CREATE TABLE "player_star_observations" (
	"game_id" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"star_id" uuid NOT NULL,
	"observed_turn" integer NOT NULL,
	"visible_at_observation" boolean NOT NULL,
	"name" text NOT NULL,
	"preset" "star_preset" NOT NULL,
	CONSTRAINT "player_star_observations_game_id_player_id_star_id_pk" PRIMARY KEY("game_id","player_id","star_id")
);
--> statement-breakpoint
CREATE TABLE "players" (
	"game_id" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"color" "player_color" NOT NULL,
	"credits" integer,
	"is_ready" boolean DEFAULT false NOT NULL,
	"visible_ship_ids" uuid[] NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "players_game_id_player_id_pk" PRIMARY KEY("game_id","player_id"),
	CONSTRAINT "players_game_id_color_unique" UNIQUE("game_id","color")
);
--> statement-breakpoint
CREATE TABLE "resources" (
	"game_id" integer NOT NULL,
	"id" uuid NOT NULL,
	"planet_id" uuid,
	"ship_id" uuid,
	"type" "resource_type" NOT NULL,
	CONSTRAINT "resources_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "resources_inventory" CHECK (num_nonnulls("resources"."planet_id", "resources"."ship_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "ships" (
	"game_id" integer NOT NULL,
	"id" uuid NOT NULL,
	"owner_player_id" uuid NOT NULL,
	"type" "ship_type" NOT NULL,
	"x" double precision NOT NULL,
	"y" double precision NOT NULL,
	"departure_speed" double precision,
	"turns_traveled" integer,
	"turns_required" integer,
	"navigation" "navigation_state" NOT NULL,
	"at_star_id" uuid,
	"at_planet_id" uuid,
	"origin_star_id" uuid,
	"origin_planet_id" uuid,
	"destination_star_id" uuid,
	"destination_planet_id" uuid,
	CONSTRAINT "ships_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "ships_navigation_bodies" CHECK (
      case "ships"."navigation"
        when 'STATIONED' then num_nonnulls("ships"."at_star_id", "ships"."at_planet_id") = 1
          and num_nonnulls("ships"."departure_speed", "ships"."turns_traveled", "ships"."turns_required", "ships"."origin_star_id", "ships"."origin_planet_id", "ships"."destination_star_id", "ships"."destination_planet_id") = 0
        when 'IN_TRANSIT' then num_nonnulls("ships"."at_star_id", "ships"."at_planet_id") = 0
          and num_nonnulls("ships"."origin_star_id", "ships"."origin_planet_id") = 1
          and num_nonnulls("ships"."departure_speed", "ships"."turns_traveled", "ships"."turns_required") = 3
          and num_nonnulls("ships"."destination_star_id", "ships"."destination_planet_id") = 1
        else false
      end)
);
--> statement-breakpoint
CREATE TABLE "stars" (
	"game_id" integer NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"preset" "star_preset" NOT NULL,
	"coordinates" text NOT NULL,
	"x" double precision NOT NULL,
	"y" double precision NOT NULL,
	CONSTRAINT "stars_game_id_id_pk" PRIMARY KEY("game_id","id")
);
--> statement-breakpoint
CREATE TABLE "turns_processing" (
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"scheduled_for" timestamp NOT NULL,
	"processing_started_at" timestamp,
	"processing_ended_at" timestamp,
	CONSTRAINT "turns_processing_game_id_turn_pk" PRIMARY KEY("game_id","turn")
);
--> statement-breakpoint
CREATE TABLE "turns" (
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"status" "turn_status" NOT NULL,
	"started_at" timestamp NOT NULL,
	"ends_at" timestamp NOT NULL,
	"closed_at" timestamp,
	"rng_generator_state" bigint NOT NULL,
	"rng_spare_normal" double precision,
	CONSTRAINT "turns_game_id_turn_pk" PRIMARY KEY("game_id","turn")
);
--> statement-breakpoint
ALTER TABLE "buildings" ADD CONSTRAINT "buildings_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_created_by_account_id_accounts_id_fk" FOREIGN KEY ("created_by_account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planets" ADD CONSTRAINT "planets_gameId_starId_planets_fk" FOREIGN KEY ("game_id","star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planets" ADD CONSTRAINT "planets_gameId_ownerPlayerId_game_players_fk" FOREIGN KEY ("game_id","owner_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_planet_observations" ADD CONSTRAINT "player_planet_observations_player_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_planet_observations" ADD CONSTRAINT "player_planet_observations_planet_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_planet_observations" ADD CONSTRAINT "player_planet_observations_turn_fk" FOREIGN KEY ("game_id","observed_turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_planet_observations" ADD CONSTRAINT "player_planet_observations_owner_fk" FOREIGN KEY ("game_id","owner_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_star_observations" ADD CONSTRAINT "player_star_observations_player_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_star_observations" ADD CONSTRAINT "player_star_observations_star_fk" FOREIGN KEY ("game_id","star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_star_observations" ADD CONSTRAINT "player_star_observations_turn_fk" FOREIGN KEY ("game_id","observed_turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_player_id_accounts_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_game_id_ship_id_ships_game_id_id_fk" FOREIGN KEY ("game_id","ship_id") REFERENCES "public"."ships"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_owner_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","owner_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_at_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","at_star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_at_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","at_planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_origin_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","origin_star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_origin_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","origin_planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_destination_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","destination_star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_destination_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","destination_planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stars" ADD CONSTRAINT "stars_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turns_processing" ADD CONSTRAINT "turns_processing_game_id_turn_turns_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turns" ADD CONSTRAINT "turns_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "auth_id_idx" ON "accounts" USING btree ("auth_id");--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_alias_unique" ON "accounts" USING btree (lower("alias"));--> statement-breakpoint
CREATE INDEX "orders_game_id_turn_player_id_idx" ON "orders" USING btree ("game_id","turn","player_id");--> statement-breakpoint
CREATE INDEX "resources_game_ship_idx" ON "resources" USING btree ("game_id","ship_id");--> statement-breakpoint
CREATE INDEX "resources_game_planet_idx" ON "resources" USING btree ("game_id","planet_id");--> statement-breakpoint
CREATE INDEX "turns_processing_scheduled_for_idx" ON "turns_processing" USING btree ("scheduled_for");--> statement-breakpoint
CREATE UNIQUE INDEX "turns_one_open_turn_per_game_unique" ON "turns" USING btree ("game_id") WHERE "turns"."status" <> 'COMPLETED';--> statement-breakpoint
CREATE INDEX "turns_status_ends_at_idx" ON "turns" USING btree ("status","ends_at");