CREATE TABLE "unload_orders" (
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"ship_id" text NOT NULL,
	"player_id" uuid NOT NULL,
	"planet_id" text,
	"star_id" text,
	"pile" "pile" NOT NULL,
	"item_ids" jsonb NOT NULL,
	CONSTRAINT "unload_orders_game_id_turn_id_pk" PRIMARY KEY("game_id","turn","id"),
	CONSTRAINT "one_unload_per_ship_turn" UNIQUE("game_id","turn","ship_id"),
	CONSTRAINT "unload_one_destination" CHECK (num_nonnulls("unload_orders"."planet_id","unload_orders"."star_id")=1 AND ("unload_orders"."star_id" IS NULL OR ("unload_orders"."star_id"='sun' AND "unload_orders"."pile"='DROP_OFF')))
);
--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "delivered_turn" integer;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "delivering_player_id" uuid;--> statement-breakpoint
ALTER TABLE "unload_orders" ADD CONSTRAINT "unload_orders_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unload_orders" ADD CONSTRAINT "unload_orders_game_id_ship_id_ships_game_id_id_fk" FOREIGN KEY ("game_id","ship_id") REFERENCES "public"."ships"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unload_orders" ADD CONSTRAINT "unload_orders_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unload_orders" ADD CONSTRAINT "unload_orders_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unload_orders" ADD CONSTRAINT "unload_orders_game_id_star_id_stars_game_id_id_fk" FOREIGN KEY ("game_id","star_id") REFERENCES "public"."stars"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_game_id_delivering_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","delivering_player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_sun_delivery" CHECK (("items"."delivered_turn" IS NULL AND "items"."delivering_player_id" IS NULL) OR ("items"."delivered_turn" IS NOT NULL AND "items"."delivering_player_id" IS NOT NULL AND "items"."star_id" IS NOT NULL AND "items"."star_id"='sun'));