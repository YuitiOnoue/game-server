CREATE TABLE `external_results` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`draw_id` integer,
	`game_name` text,
	`winner_team` integer,
	`teams` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`draw_id`) REFERENCES `team_draws`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `external_results_session_idx` ON `external_results` (`session_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `external_results_draw_unique` ON `external_results` (`draw_id`);