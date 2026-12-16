ALTER TABLE `session_astra_budget` ADD COLUMN `expires_at` integer;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `session_astra_response` (
  `message_id` text PRIMARY KEY NOT NULL REFERENCES `message`(`id`) ON DELETE CASCADE,
  `session_id` text NOT NULL REFERENCES `session`(`id`) ON DELETE CASCADE,
  `user_id` text NOT NULL REFERENCES `message`(`id`) ON DELETE CASCADE,
  `route` text NOT NULL,
  `output` text NOT NULL,
  `switched` integer NOT NULL,
  `expired` integer NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `session_astra_response_turn_idx` ON `session_astra_response` (`session_id`, `user_id`);
