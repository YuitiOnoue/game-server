CREATE TABLE `presets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`config` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
ALTER TABLE `matches` ADD `game_name` text;--> statement-breakpoint
ALTER TABLE `matches` ADD `preset_id` integer;--> statement-breakpoint
ALTER TABLE `team_draw_settings` ADD `ranked_game` text;--> statement-breakpoint
ALTER TABLE `team_draws` ADD `ranked_game` text;--> statement-breakpoint
ALTER TABLE `team_draws` ADD `team_strengths` text;--> statement-breakpoint
-- Presets de exemplo (RF-10.6): os mesmos de EXAMPLE_PRESETS (src/domain/preset.ts).
INSERT INTO `presets` (`name`, `config`) VALUES ('Truco', '{"match":{"turnUnit":"team","rules":{"reverse":false,"skip":false,"eliminate":false},"scoring":{"by":"team","allowNegative":false,"win":{"winner":"highest","end":{"type":"score","target":12}},"tie":"draw"},"shortcuts":[]},"order":"list","weights":{"wins":2,"position":1,"points":1}}');
--> statement-breakpoint
INSERT INTO `presets` (`name`, `config`) VALUES ('Tranca', '{"match":{"turnUnit":"team","rules":{"reverse":false,"skip":false,"eliminate":false},"scoring":{"by":"team","allowNegative":true,"win":{"winner":"highest","end":{"type":"score","target":3000}},"tie":"draw"},"shortcuts":[]},"order":"list","weights":{"wins":2,"position":1,"points":1}}');
--> statement-breakpoint
INSERT INTO `presets` (`name`, `config`) VALUES ('Copas', '{"match":{"turnUnit":"player","rules":{"reverse":false,"skip":false,"eliminate":false},"scoring":{"by":"player","allowNegative":false,"win":{"winner":"lowest","end":{"type":"score","target":100}},"tie":"draw"},"shortcuts":[]},"order":"list","weights":{"wins":2,"position":1,"points":1}}');
--> statement-breakpoint
INSERT INTO `presets` (`name`, `config`) VALUES ('Mímica', '{"match":{"turnUnit":"teamRotation","rules":{"reverse":false,"skip":false,"eliminate":false},"scoring":{"by":"team","allowNegative":false,"win":{"winner":"highest","end":{"type":"score","target":10}},"tie":"draw"},"timer":{"seconds":60,"onExpire":"pass","alert":{"vibrate":true,"sound":true}},"shortcuts":[]},"order":"list","weights":{"wins":2,"position":1,"points":1}}');
--> statement-breakpoint
INSERT INTO `presets` (`name`, `config`) VALUES ('Partida livre', '{"match":{"turnUnit":"player","rules":{"reverse":false,"skip":false,"eliminate":false},"scoring":{"by":"player","allowNegative":false,"win":{"winner":"highest","end":{"type":"manual"}},"tie":"draw"},"shortcuts":["dados"]},"order":"list","weights":{"wins":2,"position":1,"points":1}}');