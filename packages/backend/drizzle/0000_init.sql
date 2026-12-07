CREATE TYPE "public"."building_type" AS ENUM('COMMAND_CENTER', 'TRADE_CENTER', 'SHIPYARD', 'MINE', 'REFINERY');--> statement-breakpoint
CREATE TYPE "public"."game_status" AS ENUM('WAITING_FOR_PLAYERS', 'READY_TO_START', 'IN_PROGRESS', 'ENDED');--> statement-breakpoint
CREATE TYPE "public"."item_type" AS ENUM('METAL', 'ALLOY');--> statement-breakpoint
CREATE TYPE "public"."output_ownership" AS ENUM('owner', 'public');--> statement-breakpoint
CREATE TYPE "public"."planet_biome" AS ENUM('OCEANIC', 'METALLIC', 'FROZEN', 'VOLCANIC', 'GAS');--> statement-breakpoint
CREATE TYPE "public"."planet_size" AS ENUM('SMALL', 'MEDIUM', 'LARGE');--> statement-breakpoint
CREATE TYPE "public"."player_color" AS ENUM('TURQUOISE', 'RED', 'BLUE', 'TEAL', 'PURPLE', 'YELLOW', 'ORANGE', 'GREEN', 'LIGHT_PINK', 'VIOLET', 'LIGHT_GREY', 'DARK_GREEN', 'BROWN', 'LIGHT_GREEN', 'DARK_GREY', 'PINK');--> statement-breakpoint
CREATE TYPE "public"."ship_type" AS ENUM('TRANSPORT', 'SCOUT', 'COLONY_SHIP');--> statement-breakpoint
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
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"type" "building_type" NOT NULL,
	"planet_id" text NOT NULL,
	"site" integer NOT NULL,
	"mine_output" "output_ownership",
	CONSTRAINT "buildings_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "buildings_one_per_site" UNIQUE("game_id","planet_id","site")
);
--> statement-breakpoint
CREATE TABLE "games" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "games_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"created_by_account_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"started_at" timestamp,
	"swarm_target" integer,
	"final_turn" integer,
	"outcome" text,
	"ended_at" timestamp,
	"status" "game_status" DEFAULT 'WAITING_FOR_PLAYERS' NOT NULL,
	"name" text NOT NULL,
	"nb_seats" integer NOT NULL,
	"turn_interval_seconds" integer NOT NULL,
	"map_generation_seed" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "item_haul_legs" (
	"game_id" integer NOT NULL,
	"item_id" text NOT NULL,
	"turn" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"distance" double precision NOT NULL,
	CONSTRAINT "item_haul_legs_game_id_item_id_turn_pk" PRIMARY KEY("game_id","item_id","turn")
);
--> statement-breakpoint
CREATE TABLE "items" (
	"game_id" integer NOT NULL,
	"id" text NOT NULL,
	"type" "item_type" NOT NULL,
	"producer_player_id" uuid NOT NULL,
	"produced_turn" integer NOT NULL,
	"origin_planet_id" text NOT NULL,
	"origin_site" integer NOT NULL,
	"components" jsonb,
	"planet_id" text,
	"star_id" text,
	"delivered_turn" integer,
	"delivering_player_id" uuid,
	"ship_id" text,
	"owner_player_id" uuid,
	CONSTRAINT "items_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "items_one_location" CHECK (num_nonnulls("items"."planet_id","items"."star_id","items"."ship_id")=1 AND ("items"."star_id" IS NULL OR ("items"."star_id"='sun' AND "items"."owner_player_id" IS NULL))),
	CONSTRAINT "items_sun_delivery" CHECK (("items"."delivered_turn" IS NULL AND "items"."delivering_player_id" IS NULL) OR ("items"."delivered_turn" IS NOT NULL AND "items"."delivering_player_id" IS NOT NULL AND "items"."star_id" IS NOT NULL AND "items"."star_id"='sun'))
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"payload" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "planet_observations" (
	"game_id" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"planet_id" text NOT NULL,
	"observed_turn" integer NOT NULL,
	"facts" jsonb NOT NULL,
	"buildings" jsonb NOT NULL,
	CONSTRAINT "planet_observations_game_id_player_id_planet_id_pk" PRIMARY KEY("game_id","player_id","planet_id")
);
--> statement-breakpoint
CREATE TABLE "planets" (
	"game_id" integer NOT NULL,
	"star_id" text NOT NULL,
	"id" text NOT NULL,
	"owner_player_id" uuid,
	"name" varchar(36) NOT NULL,
	"coordinates" text NOT NULL,
	"x" double precision NOT NULL,
	"y" double precision NOT NULL,
	"biome" "planet_biome" NOT NULL,
	"size" "planet_size" NOT NULL,
	"metal_production" integer NOT NULL,
	"remaining_metal_deposit" integer NOT NULL,
	"area" integer NOT NULL,
	CONSTRAINT "planets_game_id_id_pk" PRIMARY KEY("game_id","id")
);
--> statement-breakpoint
CREATE TABLE "players" (
	"game_id" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"color" "player_color" NOT NULL,
	"credit_balance" numeric,
	"is_ready" boolean DEFAULT false NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "players_game_id_player_id_pk" PRIMARY KEY("game_id","player_id"),
	CONSTRAINT "players_game_id_color_unique" UNIQUE("game_id","color")
);
--> statement-breakpoint
CREATE TABLE "ships" (
	"game_id" integer NOT NULL,
	"id" text NOT NULL,
	"type" "ship_type" NOT NULL,
	"owner_player_id" uuid NOT NULL,
	"planet_id" text,
	"star_id" text,
	"trip" jsonb,
	CONSTRAINT "ships_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "ships_exactly_one_location" CHECK (num_nonnulls("ships"."planet_id","ships"."star_id","ships"."trip") = 1)
);
--> statement-breakpoint
CREATE TABLE "stars" (
	"game_id" integer NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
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
ALTER TABLE "item_haul_legs" ADD CONSTRAINT "item_haul_legs_game_id_item_id_items_game_id_id_fk" FOREIGN KEY ("game_id","item_id") REFERENCES "public"."items"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_haul_legs" ADD CONSTRAINT "item_haul_legs_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_haul_legs" ADD CONSTRAINT "item_haul_legs_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_ship_id_ships_game_id_id_fk" FOREIGN KEY ("game_id","ship_id") REFERENCES "public"."ships"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_delivering_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","delivering_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_owner_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","owner_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_producer_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","producer_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_origin_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","origin_planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planet_observations" ADD CONSTRAINT "planet_observations_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planet_observations" ADD CONSTRAINT "planet_observations_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planets" ADD CONSTRAINT "planets_gameId_starId_planets_fk" FOREIGN KEY ("game_id","star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planets" ADD CONSTRAINT "planets_gameId_ownerPlayerId_game_players_fk" FOREIGN KEY ("game_id","owner_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_player_id_accounts_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_owner_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","owner_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stars" ADD CONSTRAINT "stars_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turns_processing" ADD CONSTRAINT "turns_processing_game_id_turn_turns_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turns" ADD CONSTRAINT "turns_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "auth_id_idx" ON "accounts" USING btree ("auth_id");--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_alias_unique" ON "accounts" USING btree (lower("alias"));--> statement-breakpoint
CREATE UNIQUE INDEX "buildings_one_command_center_per_planet" ON "buildings" USING btree ("game_id","planet_id") WHERE "buildings"."type" = 'COMMAND_CENTER';--> statement-breakpoint
CREATE INDEX "orders_game_turn_player_idx" ON "orders" USING btree ("game_id","turn","player_id");--> statement-breakpoint
CREATE INDEX "turns_processing_scheduled_for_idx" ON "turns_processing" USING btree ("scheduled_for");--> statement-breakpoint
CREATE UNIQUE INDEX "turns_one_open_turn_per_game_unique" ON "turns" USING btree ("game_id") WHERE "turns"."status" <> 'COMPLETED';--> statement-breakpoint
CREATE INDEX "turns_status_ends_at_idx" ON "turns" USING btree ("status","ends_at");