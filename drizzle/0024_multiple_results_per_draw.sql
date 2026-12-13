DROP INDEX `external_results_draw_unique`;--> statement-breakpoint
CREATE INDEX `external_results_draw_idx` ON `external_results` (`draw_id`);