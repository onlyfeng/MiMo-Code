CREATE TABLE IF NOT EXISTS `session_astra_budget` (
  `session_id` text PRIMARY KEY NOT NULL REFERENCES `session`(`id`) ON DELETE CASCADE,
  `user_id` text NOT NULL REFERENCES `message`(`id`) ON DELETE CASCADE,
  `deadline` integer NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `session_astra_budget_user_idx` ON `session_astra_budget` (`user_id`);
