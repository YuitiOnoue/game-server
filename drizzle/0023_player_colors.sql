CREATE TABLE `player_colors` (
	`player_id` integer PRIMARY KEY NOT NULL,
	`session_id` integer NOT NULL,
	`slot` integer NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `player_colors_session_idx` ON `player_colors` (`session_id`);
--> statement-breakpoint
INSERT INTO `player_colors` (`player_id`, `session_id`, `slot`)
SELECT `id`, `session_id`, ROW_NUMBER() OVER (PARTITION BY `session_id` ORDER BY `id`) - 1
FROM `players`;
--> statement-breakpoint
CREATE TRIGGER `assign_player_color`
AFTER INSERT ON `players`
BEGIN
  INSERT OR IGNORE INTO `player_colors` (`player_id`, `session_id`, `slot`)
  SELECT NEW.`id`, NEW.`session_id`, COALESCE(MAX(`slot`) + 1, 0)
  FROM `player_colors` WHERE `session_id` = NEW.`session_id`;
END;
