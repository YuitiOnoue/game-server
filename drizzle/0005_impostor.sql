CREATE TABLE `impostor_games` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`status` text DEFAULT 'playing' NOT NULL,
	`state` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`finished_at` integer,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `impostor_games_session_idx` ON `impostor_games` (`session_id`);--> statement-breakpoint
CREATE TABLE `impostor_settings` (
	`session_id` integer PRIMARY KEY NOT NULL,
	`config` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
