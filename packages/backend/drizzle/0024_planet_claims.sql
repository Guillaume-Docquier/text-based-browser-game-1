CREATE TABLE "claim_orders" (
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"ship_id" text NOT NULL,
	"player_id" uuid NOT NULL,
	"planet_id" text NOT NULL,
	CONSTRAINT "claim_orders_game_id_id_pk" PRIMARY KEY("game_id","id"),
	CONSTRAINT "one_claim_per_player_planet_turn" UNIQUE("game_id","turn","player_id","planet_id"),
	CONSTRAINT "one_claim_per_ship_per_turn" UNIQUE("game_id","turn","ship_id")
);
--> statement-breakpoint
ALTER TABLE "claim_orders" ADD CONSTRAINT "claim_orders_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_orders" ADD CONSTRAINT "claim_orders_game_id_ship_id_ships_game_id_id_fk" FOREIGN KEY ("game_id","ship_id") REFERENCES "public"."ships"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_orders" ADD CONSTRAINT "claim_orders_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_orders" ADD CONSTRAINT "claim_orders_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;