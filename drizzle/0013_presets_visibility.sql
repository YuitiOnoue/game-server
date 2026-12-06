ALTER TABLE `presets` ADD `hidden` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- RF-03.8: o preset de exemplo Truco passa a ser "Sem turno" (se ainda estiver por time).
UPDATE `presets` SET `config` = json_set(`config`, '$.match.turnUnit', 'none') WHERE `name` = 'Truco' AND json_extract(`config`, '$.match.turnUnit') = 'team';
--> statement-breakpoint
-- RF-10.4: a partida avulsa assumiu o papel do preset de exemplo "Partida livre", que sai.
UPDATE `matches` SET `preset_id` = NULL WHERE `preset_id` IN (SELECT `id` FROM `presets` WHERE `name` = 'Partida livre');
--> statement-breakpoint
DELETE FROM `presets` WHERE `name` = 'Partida livre';
