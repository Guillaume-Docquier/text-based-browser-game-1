UPDATE games AS g
SET swarm_target = 12 * participants.player_count
FROM (
  SELECT game_id, count(*)::integer AS player_count
  FROM players
  GROUP BY game_id
) AS participants
WHERE g.id = participants.game_id AND g.started_at IS NOT NULL AND g.swarm_target IS NULL;
