CREATE TABLE "item_haul_legs" (
	"game_id" integer NOT NULL,
	"item_id" text NOT NULL,
	"turn" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"distance" double precision NOT NULL,
	CONSTRAINT "item_haul_legs_game_id_item_id_turn_pk" PRIMARY KEY("game_id","item_id","turn")
);
--> statement-breakpoint
ALTER TABLE "item_haul_legs" ADD CONSTRAINT "item_haul_legs_game_id_item_id_items_game_id_id_fk" FOREIGN KEY ("game_id","item_id") REFERENCES "public"."items"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_haul_legs" ADD CONSTRAINT "item_haul_legs_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_haul_legs" ADD CONSTRAINT "item_haul_legs_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;