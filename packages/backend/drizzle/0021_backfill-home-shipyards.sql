WITH yards AS MATERIALIZED (
  SELECT p.game_id,p.id,p.area,COALESCE(free.site,p.area) AS site
  FROM planets p
  JOIN buildings command ON command.game_id=p.game_id AND command.planet_id=p.id AND command.type='COMMAND_CENTER'
  LEFT JOIN LATERAL (
    SELECT slot.site FROM generate_series(0,p.area-1) AS slot(site)
    WHERE NOT EXISTS (SELECT 1 FROM buildings b WHERE (b.game_id,b.planet_id,b.site)=(p.game_id,p.id,slot.site))
      AND NOT EXISTS (SELECT 1 FROM construction_orders o WHERE (o.game_id,o.planet_id,o.site)=(p.game_id,p.id,slot.site))
    ORDER BY slot.site LIMIT 1
  ) free ON true
  WHERE p.owner_player_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM buildings b WHERE b.game_id=p.game_id AND b.planet_id=p.id AND b.type='SHIPYARD'
  )
), expanded AS (
  UPDATE planets p SET area=p.area+1 FROM yards y
  WHERE (p.game_id,p.id)=(y.game_id,y.id) AND y.site=y.area
)
INSERT INTO buildings(game_id,planet_id,type,site) SELECT game_id,id,'SHIPYARD',site FROM yards;
