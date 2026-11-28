ALTER TYPE "public"."building_type" RENAME TO "building_type_before_shipyards";
--> statement-breakpoint
CREATE TYPE "public"."building_type" AS ENUM ('COMMAND_CENTER', 'TRADE_CENTER', 'SHIPYARD');
--> statement-breakpoint
DROP INDEX "buildings_one_command_center_per_planet";
--> statement-breakpoint
ALTER TABLE "buildings" ALTER COLUMN "type" TYPE "public"."building_type" USING "type"::text::"public"."building_type";
--> statement-breakpoint
CREATE UNIQUE INDEX "buildings_one_command_center_per_planet" ON "buildings" USING btree ("game_id", "planet_id") WHERE "type" = 'COMMAND_CENTER';
--> statement-breakpoint
ALTER TABLE "construction_orders" ALTER COLUMN "type" TYPE "public"."building_type" USING "type"::text::"public"."building_type";
--> statement-breakpoint
DROP TYPE "public"."building_type_before_shipyards";
--> statement-breakpoint
CREATE TABLE "shipbuild_orders" (
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"yard_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"type" "ship_type" NOT NULL,
	"cost" double precision NOT NULL,
	CONSTRAINT "shipbuild_orders_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "one_shipbuild_per_yard_per_turn" UNIQUE("game_id","turn","yard_id")
);
--> statement-breakpoint
ALTER TABLE "shipbuild_orders" ADD CONSTRAINT "shipbuild_orders_game_id_yard_id_buildings_game_id_id_fk" FOREIGN KEY ("game_id","yard_id") REFERENCES "public"."buildings"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipbuild_orders" ADD CONSTRAINT "shipbuild_orders_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipbuild_orders" ADD CONSTRAINT "shipbuild_orders_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;