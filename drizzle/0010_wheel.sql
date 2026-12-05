CREATE TABLE `wheel_lists` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`name` text NOT NULL,
	`options` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `wheel_lists_session_idx` ON `wheel_lists` (`session_id`);--> statement-breakpoint
CREATE TABLE `wheel_states` (
	`session_id` integer PRIMARY KEY NOT NULL,
	`source` text DEFAULT 'players' NOT NULL,
	`without_replacement` integer DEFAULT false NOT NULL,
	`removed` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
