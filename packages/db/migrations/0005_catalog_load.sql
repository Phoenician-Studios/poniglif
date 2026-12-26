ALTER TABLE `card_set` ADD `provider` text;--> statement-breakpoint
ALTER TABLE `card_set` ADD `provider_id` text;--> statement-breakpoint
ALTER TABLE `card_set` ADD `loaded_at` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `card_set_provider_id` ON `card_set` (`provider`,`provider_id`);--> statement-breakpoint
ALTER TABLE `printing` ADD `image_link` text;--> statement-breakpoint
ALTER TABLE `printing` ADD `seen_at` integer;--> statement-breakpoint
ALTER TABLE `printing` ADD `hidden_at` integer;