CREATE TABLE `fodinha_games` (
	`session_id` integer PRIMARY KEY NOT NULL,
	`state` text NOT NULL,
	`previous` text,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
