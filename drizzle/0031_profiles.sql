CREATE TABLE `player_profiles` (
	`player_id` integer PRIMARY KEY NOT NULL,
	`session_id` integer NOT NULL,
	`profile_id` integer NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `player_profiles_session_idx` ON `player_profiles` (`session_id`);--> statement-breakpoint
CREATE INDEX `player_profiles_profile_idx` ON `player_profiles` (`profile_id`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
-- RF-18.2: um perfil por nome (sem diferenciar maiúsculas e acentos) para quem já está nas sessões.
CREATE TABLE `__player_keys` AS
SELECT `id`, `session_id`, `name`, DENSE_RANK() OVER (ORDER BY `key`) AS `profile_id`
FROM (
  SELECT `id`, `session_id`, `name`,
    lower(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(trim(`name`),'Á','a'),'À','a'),'Â','a'),'Ã','a'),'Ä','a'),'á','a'),'à','a'),'â','a'),'ã','a'),'ä','a'),'É','e'),'È','e'),'Ê','e'),'Ë','e'),'é','e'),'è','e'),'ê','e'),'ë','e'),'Í','i'),'Ì','i'),'Î','i'),'Ï','i'),'í','i'),'ì','i'),'î','i'),'ï','i'),'Ó','o'),'Ò','o'),'Ô','o'),'Õ','o'),'Ö','o'),'ó','o'),'ò','o'),'ô','o'),'õ','o'),'ö','o'),'Ú','u'),'Ù','u'),'Û','u'),'Ü','u'),'ú','u'),'ù','u'),'û','u'),'ü','u'),'Ç','c'),'ç','c'),'Ñ','n'),'ñ','n')) AS `key`
  FROM `players`
);
--> statement-breakpoint
INSERT INTO `profiles` (`id`, `name`)
SELECT `profile_id`, `name` FROM `__player_keys`
WHERE `id` IN (SELECT MAX(`id`) FROM `__player_keys` GROUP BY `profile_id`);
--> statement-breakpoint
INSERT INTO `player_profiles` (`player_id`, `session_id`, `profile_id`)
SELECT `id`, `session_id`, `profile_id` FROM `__player_keys`;
--> statement-breakpoint
DROP TABLE `__player_keys`;
