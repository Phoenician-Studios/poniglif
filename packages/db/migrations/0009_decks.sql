CREATE TABLE `deck` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`leader_number` text,
	`format` text DEFAULT 'standard' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`leader_number`) REFERENCES `card`(`number`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `deck_user` ON `deck` (`user_id`);--> statement-breakpoint
CREATE TABLE `deck_card` (
	`deck_id` text NOT NULL,
	`card_number` text NOT NULL,
	`quantity` integer NOT NULL,
	PRIMARY KEY(`deck_id`, `card_number`),
	FOREIGN KEY (`deck_id`) REFERENCES `deck`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`card_number`) REFERENCES `card`(`number`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "deck_card_quantity" CHECK(typeof("deck_card"."quantity") = 'integer' and "deck_card"."quantity" >= 1)
);
