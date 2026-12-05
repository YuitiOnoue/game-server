CREATE TABLE `timer_states` (
	`session_id` integer PRIMARY KEY NOT NULL,
	`settings` text NOT NULL,
	`turn_left_ms` integer,
	`clock` text,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
