CREATE TABLE `character_draw_settings` (
	`session_id` integer PRIMARY KEY NOT NULL,
	`list_id` integer,
	`repeat_rule` text DEFAULT 'team' NOT NULL,
	`excluded` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `character_draws` (
	`session_id` integer PRIMARY KEY NOT NULL,
	`list_name` text NOT NULL,
	`results` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `character_lists` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`entries` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
ALTER TABLE `team_draw_settings` ADD `ranked_source` text DEFAULT 'results' NOT NULL;--> statement-breakpoint
ALTER TABLE `team_draw_settings` ADD `ranked_list_id` integer;