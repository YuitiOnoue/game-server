CREATE TABLE `team_draw_members` (
	`draw_id` integer NOT NULL,
	`player_id` integer NOT NULL,
	`team_index` integer NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`draw_id`, `player_id`),
	FOREIGN KEY (`draw_id`) REFERENCES `team_draws`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `team_draw_settings` (
	`session_id` integer PRIMARY KEY NOT NULL,
	`mode` text DEFAULT 'random' NOT NULL,
	`sizing_by` text DEFAULT 'teamCount' NOT NULL,
	`sizing_value` integer DEFAULT 2 NOT NULL,
	`constraints` text DEFAULT '{"fixed":{},"together":[],"apart":[]}' NOT NULL,
	`manual_assignment` text DEFAULT '{}' NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `team_draws` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`mode` text NOT NULL,
	`team_count` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `team_draws_session_idx` ON `team_draws` (`session_id`);