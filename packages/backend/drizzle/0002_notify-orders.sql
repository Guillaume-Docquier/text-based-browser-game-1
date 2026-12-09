CREATE FUNCTION notify_player_orders_changed() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM pg_notify('orders_changed', json_build_object('gameId', OLD.game_id, 'playerId', OLD.player_id)::text);
  ELSE
    PERFORM pg_notify('orders_changed', json_build_object('gameId', NEW.game_id, 'playerId', NEW.player_id)::text);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER changed_player_orders
AFTER INSERT OR DELETE ON orders
FOR EACH ROW EXECUTE FUNCTION notify_player_orders_changed();
--> statement-breakpoint
CREATE FUNCTION notify_new_turn_orders() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('orders_changed', json_build_object('gameId', NEW.game_id)::text);
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER inserted_turn_orders
AFTER INSERT ON turns
FOR EACH ROW EXECUTE FUNCTION notify_new_turn_orders();
