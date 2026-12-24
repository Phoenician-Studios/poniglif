CREATE TABLE `card` (
	`number` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`colors` text NOT NULL,
	`cost` integer,
	`power` integer,
	`counter` integer,
	`attribute` text,
	`traits` text NOT NULL,
	`effect` text,
	`block_number` integer
);
--> statement-breakpoint
CREATE TABLE `card_set` (
	`code` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`released_on` text,
	CONSTRAINT "card_set_released_on" CHECK("card_set"."released_on" is date("card_set"."released_on"))
);
--> statement-breakpoint
CREATE TABLE `disposal` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`printing_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`price_cents` integer NOT NULL,
	`fee_cents` integer DEFAULT 0 NOT NULL,
	`sold_on` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`printing_id`) REFERENCES `printing`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "disposal_quantity" CHECK(typeof("disposal"."quantity") = 'integer' and "disposal"."quantity" >= 1),
	CONSTRAINT "disposal_price_cents" CHECK(typeof("disposal"."price_cents") = 'integer' and "disposal"."price_cents" >= 0),
	CONSTRAINT "disposal_fee_cents" CHECK(typeof("disposal"."fee_cents") = 'integer' and "disposal"."fee_cents" >= 0),
	CONSTRAINT "disposal_sold_on" CHECK("disposal"."sold_on" is date("disposal"."sold_on"))
);
--> statement-breakpoint
CREATE INDEX `disposal_user_printing` ON `disposal` (`user_id`,`printing_id`);--> statement-breakpoint
CREATE TABLE `disposal_allocation` (
	`disposal_id` text NOT NULL,
	`purchase_id` text NOT NULL,
	`quantity` integer NOT NULL,
	PRIMARY KEY(`disposal_id`, `purchase_id`),
	FOREIGN KEY (`disposal_id`) REFERENCES `disposal`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`purchase_id`) REFERENCES `purchase`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "disposal_allocation_quantity" CHECK(typeof("disposal_allocation"."quantity") = 'integer' and "disposal_allocation"."quantity" >= 1)
);
--> statement-breakpoint
CREATE INDEX `disposal_allocation_purchase` ON `disposal_allocation` (`purchase_id`);--> statement-breakpoint
CREATE TABLE `market_sale` (
	`id` text PRIMARY KEY NOT NULL,
	`printing_id` text NOT NULL,
	`price_cents` integer NOT NULL,
	`sold_on` text NOT NULL,
	`title` text NOT NULL,
	`provider` text NOT NULL,
	`provider_id` text NOT NULL,
	FOREIGN KEY (`printing_id`) REFERENCES `printing`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "market_sale_price_cents" CHECK(typeof("market_sale"."price_cents") = 'integer' and "market_sale"."price_cents" >= 0),
	CONSTRAINT "market_sale_sold_on" CHECK("market_sale"."sold_on" is date("market_sale"."sold_on"))
);
--> statement-breakpoint
CREATE INDEX `market_sale_printing_sold_on` ON `market_sale` (`printing_id`,`sold_on`);--> statement-breakpoint
CREATE UNIQUE INDEX `market_sale_provider_id` ON `market_sale` (`provider`,`provider_id`);--> statement-breakpoint
CREATE TABLE `printing` (
	`id` text PRIMARY KEY NOT NULL,
	`card_number` text NOT NULL,
	`set_code` text NOT NULL,
	`rarity` text NOT NULL,
	`variant` text NOT NULL,
	`language` text NOT NULL,
	`image_ref` text,
	`provider` text NOT NULL,
	`provider_id` text NOT NULL,
	FOREIGN KEY (`card_number`) REFERENCES `card`(`number`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`set_code`) REFERENCES `card_set`(`code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `printing_card_number` ON `printing` (`card_number`);--> statement-breakpoint
CREATE INDEX `printing_set_code` ON `printing` (`set_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `printing_provider_id` ON `printing` (`provider`,`provider_id`);--> statement-breakpoint
CREATE TABLE `purchase` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`printing_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`remaining_quantity` integer NOT NULL,
	`cost_cents` integer,
	`purchased_on` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`printing_id`) REFERENCES `printing`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "purchase_quantity" CHECK(typeof("purchase"."quantity") = 'integer' and "purchase"."quantity" >= 1),
	CONSTRAINT "purchase_remaining_quantity" CHECK(typeof("purchase"."remaining_quantity") = 'integer' and "purchase"."remaining_quantity" >= 0 and "purchase"."remaining_quantity" <= "purchase"."quantity"),
	CONSTRAINT "purchase_cost_cents" CHECK("purchase"."cost_cents" is null or (typeof("purchase"."cost_cents") = 'integer' and "purchase"."cost_cents" >= 0)),
	CONSTRAINT "purchase_purchased_on" CHECK("purchase"."purchased_on" is date("purchase"."purchased_on"))
);
--> statement-breakpoint
CREATE INDEX `purchase_user_printing` ON `purchase` (`user_id`,`printing_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);