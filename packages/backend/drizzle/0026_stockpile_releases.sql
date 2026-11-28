CREATE TABLE "release_order_items" (
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"order_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	CONSTRAINT "release_order_items_game_id_turn_item_id_pk" PRIMARY KEY("game_id","turn","item_id")
);
--> statement-breakpoint
CREATE TABLE "release_orders" (
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"planet_id" text NOT NULL,
	CONSTRAINT "release_orders_game_id_turn_id_pk" PRIMARY KEY("game_id","turn","id")
);
--> statement-breakpoint
ALTER TABLE "release_order_items" ADD CONSTRAINT "release_order_items_game_id_turn_order_id_release_orders_game_id_turn_id_fk" FOREIGN KEY ("game_id","turn","order_id") REFERENCES "public"."release_orders"("game_id","turn","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_order_items" ADD CONSTRAINT "release_order_items_game_id_item_id_items_game_id_id_fk" FOREIGN KEY ("game_id","item_id") REFERENCES "public"."items"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_orders" ADD CONSTRAINT "release_orders_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_orders" ADD CONSTRAINT "release_orders_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_orders" ADD CONSTRAINT "release_orders_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;