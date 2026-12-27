CREATE TABLE `secret_order_rounds` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`state` text NOT NULL,
	`finished_at` integer,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "secret_order_rounds_finished" CHECK(("secret_order_rounds"."finished_at" IS NOT NULL) = (json_extract("secret_order_rounds"."state", '$.phase') = 'fim'))
);
--> statement-breakpoint
CREATE INDEX `secret_order_rounds_session_idx` ON `secret_order_rounds` (`session_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `secret_order_rounds_active_unique` ON `secret_order_rounds` (`session_id`) WHERE "secret_order_rounds"."finished_at" IS NULL;