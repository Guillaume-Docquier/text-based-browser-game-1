CREATE TABLE "load_orders" (
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"ship_id" text NOT NULL,
	"player_id" uuid NOT NULL,
	"planet_id" text NOT NULL,
	"items" jsonb NOT NULL,
	CONSTRAINT "load_orders_game_id_turn_id_pk" PRIMARY KEY("game_id","turn","id"),
	CONSTRAINT "one_load_per_ship_turn" UNIQUE("game_id","turn","ship_id")
);
--> statement-breakpoint
ALTER TABLE "items" DROP CONSTRAINT "items_one_stockpile_location";--> statement-breakpoint
ALTER TABLE "items" ALTER COLUMN "pile" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "ship_id" text;--> statement-breakpoint
ALTER TABLE "load_orders" ADD CONSTRAINT "load_orders_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "load_orders" ADD CONSTRAINT "load_orders_game_id_ship_id_ships_game_id_id_fk" FOREIGN KEY ("game_id","ship_id") REFERENCES "public"."ships"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "load_orders" ADD CONSTRAINT "load_orders_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "load_orders" ADD CONSTRAINT "load_orders_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_ship_id_ships_game_id_id_fk" FOREIGN KEY ("game_id","ship_id") REFERENCES "public"."ships"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_one_location" CHECK (num_nonnulls("items"."planet_id","items"."star_id","items"."ship_id")=1 AND (("items"."ship_id" IS NULL)=("items"."pile" IS NOT NULL)) AND ("items"."star_id" IS NULL OR ("items"."star_id"='sun' AND "items"."pile"='DROP_OFF')));