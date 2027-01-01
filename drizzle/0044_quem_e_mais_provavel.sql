CREATE TABLE `most_likely_games` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`host_id` integer NOT NULL,
	`state` text NOT NULL,
	`finished_at` integer,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "most_likely_games_finished" CHECK(("most_likely_games"."finished_at" IS NOT NULL) = (json_extract("most_likely_games"."state", '$.phase') = 'finished'))
);
--> statement-breakpoint
CREATE INDEX `most_likely_games_session_idx` ON `most_likely_games` (`session_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `most_likely_games_active_unique` ON `most_likely_games` (`session_id`) WHERE "most_likely_games"."finished_at" IS NULL;--> statement-breakpoint
CREATE TABLE `most_likely_questions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`text` text NOT NULL,
	`key` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `most_likely_questions_key_unique` ON `most_likely_questions` (`key`);