ALTER TYPE "public"."building_type" ADD VALUE 'REFINERY';--> statement-breakpoint
ALTER TYPE "public"."item_type" ADD VALUE 'ALLOY';--> statement-breakpoint
CREATE TABLE "refine_orders" (
	"game_id" integer NOT NULL,
	"turn" integer NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"refinery_id" uuid NOT NULL,
	"planet_id" text NOT NULL,
	"player_id" uuid NOT NULL,
	"item_ids" jsonb NOT NULL,
	"pile" "pile" NOT NULL,
	CONSTRAINT "refine_orders_game_id_turn_id_pk" PRIMARY KEY("game_id","turn","id"),
	CONSTRAINT "one_refinement_per_refinery_turn" UNIQUE("game_id","turn","refinery_id")
);
--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "components" jsonb;--> statement-breakpoint
ALTER TABLE "refine_orders" ADD CONSTRAINT "refine_orders_game_id_refinery_id_buildings_game_id_id_fk" FOREIGN KEY ("game_id","refinery_id") REFERENCES "public"."buildings"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refine_orders" ADD CONSTRAINT "refine_orders_game_id_player_id_players_game_id_player_id_fk" FOREIGN KEY ("game_id","player_id") REFERENCES "public"."players"("game_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refine_orders" ADD CONSTRAINT "refine_orders_game_id_planet_id_planets_game_id_id_fk" FOREIGN KEY ("game_id","planet_id") REFERENCES "public"."planets"("game_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refine_orders" ADD CONSTRAINT "refine_orders_game_id_turn_turns_game_id_turn_fk" FOREIGN KEY ("game_id","turn") REFERENCES "public"."turns"("game_id","turn") ON DELETE cascade ON UPDATE no action;