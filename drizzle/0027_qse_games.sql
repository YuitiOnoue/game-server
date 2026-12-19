CREATE TABLE `qse_games` (
	`session_id` integer PRIMARY KEY NOT NULL,
	`state` text NOT NULL,
	`previous` text,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
-- Categoria "Personagens" da lista inicial (RF-08.4, QSE-01.3): a mesma de DICTIONARY_SEED (src/domain/dictionary-seed.ts).
-- Preserve as palavras e a grafia da categoria quando ela já existe (RF-08.2).
-- SQLite lower() só normaliza ASCII. Dobre também os acentos latinos e ignore marcas combinantes.
WITH RECURSIVE
accent_groups(base, letters) AS (VALUES
  ('a', 'ÀÁÂÃÄÅàáâãäåĀāĂăĄąǍǎǞǟǠǡǺǻȀȁȂȃȦȧ'),
  ('c', 'ÇçĆćĈĉĊċČč'),
  ('d', 'Ďď'),
  ('e', 'ÈÉÊËèéêëĒēĔĕĖėĘęĚěȄȅȆȇȨȩ'),
  ('g', 'ĜĝĞğĠġĢģǦǧǴǵ'),
  ('h', 'ĤĥȞȟ'),
  ('i', 'ÌÍÎÏìíîïĨĩĪīĬĭĮįİǏǐȈȉȊȋ'),
  ('j', 'Ĵĵǰ'),
  ('k', 'ĶķǨǩ'),
  ('l', 'ĹĺĻļĽľ'),
  ('n', 'ÑñŃńŅņŇňǸǹ'),
  ('o', 'ÒÓÔÕÖòóôõöŌōŎŏŐőƠơǑǒǪǫǬǭȌȍȎȏȪȫȬȭȮȯȰȱ'),
  ('r', 'ŔŕŖŗŘřȐȑȒȓ'),
  ('s', 'ŚśŜŝŞşŠšȘș'),
  ('t', 'ŢţŤťȚț'),
  ('u', 'ÙÚÛÜùúûüŨũŪūŬŭŮůŰűŲųƯưǓǔǕǖǗǘǙǚǛǜȔȕȖȗ'),
  ('w', 'Ŵŵ'),
  ('y', 'ÝýÿŶŷŸȲȳ'),
  ('z', 'ŹźŻżŽž')
),
seed(text, hint, word_key) AS (VALUES
  ('Batman', 'Morcego', 'batman'),
  ('Homem-Aranha', 'Teia', 'homem-aranha'),
  ('Superman', 'Capa', 'superman'),
  ('Mulher-Maravilha', 'Laço', 'mulher-maravilha'),
  ('Hulk', 'Verde', 'hulk'),
  ('Harry Potter', 'Bruxo', 'harry potter'),
  ('Shrek', 'Pântano', 'shrek'),
  ('Mickey Mouse', 'Orelhas', 'mickey mouse'),
  ('Bob Esponja', 'Fundo do mar', 'bob esponja'),
  ('Pikachu', 'Choque', 'pikachu'),
  ('Mario', 'Encanador', 'mario'),
  ('Sonic', 'Velocidade', 'sonic'),
  ('Branca de Neve', 'Maçã', 'branca de neve'),
  ('Cinderela', 'Sapatinho', 'cinderela'),
  ('Chapeuzinho Vermelho', 'Lobo', 'chapeuzinho vermelho'),
  ('Pinóquio', 'Nariz', 'pinoquio'),
  ('Peter Pan', 'Voar', 'peter pan'),
  ('Saci', 'Gorro', 'saci'),
  ('Curupira', 'Pés', 'curupira'),
  ('Mônica', 'Coelho', 'monica'),
  ('Cebolinha', 'Plano', 'cebolinha'),
  ('Chaves', 'Barril', 'chaves'),
  ('Chapolin', 'Marreta', 'chapolin'),
  ('Pica-Pau', 'Bico', 'pica-pau'),
  ('Scooby-Doo', 'Mistério', 'scooby-doo'),
  ('Homer Simpson', 'Rosquinha', 'homer simpson'),
  ('Darth Vader', 'Respiração', 'darth vader'),
  ('Elsa', 'Gelo', 'elsa'),
  ('Buzz Lightyear', 'Espaço', 'buzz lightyear'),
  ('Papai Noel', 'Presentes', 'papai noel'),
  ('Sherlock Holmes', 'Lupa', 'sherlock holmes'),
  ('Drácula', 'Sangue', 'dracula')
),
categories(id, category, rest, normalized) AS (
  SELECT min(id), category, trim(category), '' FROM dictionary_words GROUP BY category
  UNION ALL
  SELECT id, category, substr(rest, 2),
    normalized || CASE
      WHEN unicode(substr(rest, 1, 1)) BETWEEN 768 AND 879 THEN ''
      ELSE coalesce((SELECT base FROM accent_groups WHERE instr(letters, substr(rest, 1, 1)) > 0),
                    lower(substr(rest, 1, 1)))
    END
  FROM categories WHERE rest <> ''
),
existing_categories(category, id) AS (
  SELECT category, id FROM categories WHERE rest = '' AND normalized = 'personagens'
),
words(rest, normalized) AS (
  SELECT trim(text), '' FROM dictionary_words WHERE category IN (SELECT category FROM existing_categories)
  UNION ALL
  SELECT substr(rest, 2),
    normalized || CASE
      WHEN unicode(substr(rest, 1, 1)) BETWEEN 768 AND 879 THEN ''
      ELSE coalesce((SELECT base FROM accent_groups WHERE instr(letters, substr(rest, 1, 1)) > 0),
                    lower(substr(rest, 1, 1)))
    END
  FROM words WHERE rest <> ''
)
INSERT INTO dictionary_words (text, category, hint, forbidden)
SELECT seed.text, coalesce((SELECT category FROM existing_categories ORDER BY id LIMIT 1), 'Personagens'), seed.hint, '[]'
FROM seed
WHERE NOT EXISTS (SELECT 1 FROM words WHERE rest = '' AND normalized = seed.word_key);
