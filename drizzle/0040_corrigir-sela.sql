-- RF-08.4: corrige a grafia na entrada original e preserva palavras editadas.
UPDATE dictionary_words
SET forbidden = '["sela","galopar","crina"]'
WHERE text = 'Cavalo'
  AND category = 'Animais'
  AND hint = 'Fazenda'
  AND json(forbidden) = '["cela","galopar","crina"]';
