-- RF-10.6: só migra o preset com o mesmo nome e a mesma configuração de exemplo.
-- json_tree compara campos e valores, sem depender da ordem das chaves do JSON.
WITH examples(name, config) AS (VALUES
  ('Truco', '{"match":{"turnUnit":"none","rules":{"reverse":false,"skip":false,"eliminate":false},"scoring":{"by":"team","allowNegative":false,"win":{"winner":"highest","end":{"type":"score","target":12}},"tie":"draw"},"shortcuts":[]},"order":"list","weights":{"wins":2,"position":1,"points":1}}'),
  ('Tranca', '{"match":{"turnUnit":"team","rules":{"reverse":false,"skip":false,"eliminate":false},"scoring":{"by":"team","allowNegative":true,"win":{"winner":"highest","end":{"type":"score","target":3000}},"tie":"draw"},"shortcuts":[]},"order":"list","weights":{"wins":2,"position":1,"points":1}}'),
  ('Copas', '{"match":{"turnUnit":"player","rules":{"reverse":false,"skip":false,"eliminate":false},"scoring":{"by":"player","allowNegative":false,"win":{"winner":"lowest","end":{"type":"score","target":100}},"tie":"draw"},"shortcuts":[]},"order":"list","weights":{"wins":2,"position":1,"points":1}}')
)
UPDATE presets SET config = json_set(config, '$.match.adjustOnClose', json('true'))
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
