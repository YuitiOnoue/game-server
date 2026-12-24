-- RF-10.6: liga o atalho Palavras no preset Mímica que ainda está como o exemplo.
-- json_tree compara campos e valores, sem depender da ordem das chaves do JSON.
WITH examples(name, config) AS (VALUES
  ('Mímica', '{"match":{"turnUnit":"teamRotation","rules":{"reverse":false,"skip":false,"eliminate":false},"scoring":{"by":"team","allowNegative":false,"win":{"winner":"highest","end":{"type":"score","target":10}},"tie":"draw"},"timer":{"seconds":60,"onExpire":"pass","alert":{"vibrate":true,"sound":true}},"hitPoints":1,"offerCloseRound":true,"shortcuts":[]},"order":"list","weights":{"wins":2,"position":1,"points":1}}')
)
UPDATE presets SET config = json_set(config, '$.match.shortcuts', json('["palavras"]'))
WHERE EXISTS (
  SELECT 1 FROM examples
  WHERE examples.name = presets.name
    AND NOT EXISTS (
      SELECT fullkey, type, atom FROM json_tree(presets.config)
      EXCEPT
      SELECT fullkey, type, atom FROM json_tree(examples.config)
    )
    AND NOT EXISTS (
      SELECT fullkey, type, atom FROM json_tree(examples.config)
      EXCEPT
      SELECT fullkey, type, atom FROM json_tree(presets.config)
    )
);
