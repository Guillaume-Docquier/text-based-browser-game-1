update "games" AS g
SET status = 'ENDED', final_turn = e.turn, outcome = e.outcome,
    ended_at = (SELECT processing_ended_at FROM turns_processing
                WHERE game_id = e.game_id AND turn = e.turn)
FROM (
WITH settled AS (
  SELECT t.game_id, t.turn, g.swarm_target,
         coalesce(sum(CASE i.type WHEN 'METAL' THEN 1 WHEN 'ALLOY' THEN 6 END), 0) AS delivered
  FROM turns t
  JOIN games g ON g.id = t.game_id AND g.status = 'IN_PROGRESS'
  LEFT JOIN items i ON i.game_id = t.game_id AND i.star_id = 'sun'
    AND i.delivered_turn = t.turn AND i.delivering_player_id IS NOT NULL
  WHERE t.status = 'COMPLETED' AND t.turn <= 100 AND g.swarm_target IS NOT NULL
  GROUP BY t.game_id, t.turn, g.swarm_target
), progress AS (
  SELECT *, sum(delivered) OVER (PARTITION BY game_id ORDER BY turn) AS total
  FROM settled
)
SELECT DISTINCT ON (game_id) game_id, turn,
         CASE WHEN total >= swarm_target THEN 'SUCCESS' ELSE 'LOSS' END AS outcome
  FROM progress
  WHERE total >= swarm_target OR turn = 100
  ORDER BY game_id, turn
) AS e
WHERE g.id = e.game_id AND g.status = 'IN_PROGRESS';
