CREATE TYPE "public"."order_type" AS ENUM('BUILD_STRUCTURE', 'BUILD_SHIP', 'MOVE_SHIP', 'LOAD_CARGO', 'UNLOAD_CARGO', 'DONATE_RESOURCE', 'CLAIM_PLANET');--> statement-breakpoint
CREATE TABLE "orders" (
	"game_id" integer NOT NULL,
	"id" uuid NOT NULL,
	"turn" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"type" "order_type" NOT NULL,
	"payload" jsonb NOT NULL,
	CONSTRAINT "orders_game_id_id_pk" PRIMARY KEY("game_id","id")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orders_game_id_turn_player_id_idx" ON "orders" USING btree ("game_id","turn","player_id");