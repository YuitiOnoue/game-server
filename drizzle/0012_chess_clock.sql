ALTER TABLE `timer_states` ADD `chess_clock` text;--> statement-breakpoint
-- RF-04.2: o antigo modo "relógio de xadrez" (tempo por jogador) passa a se chamar "player".
UPDATE `timer_states` SET `settings` = json_set(`settings`, '$.mode', 'player') WHERE json_extract(`settings`, '$.mode') = 'chess';
