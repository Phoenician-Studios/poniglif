CREATE TABLE `reference_price` (
	`printing_id` text PRIMARY KEY NOT NULL,
	`price_cents` integer,
	`checked_on` text NOT NULL,
	FOREIGN KEY (`printing_id`) REFERENCES `printing`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "reference_price_price_cents" CHECK("reference_price"."price_cents" is null or (typeof("reference_price"."price_cents") = 'integer' and "reference_price"."price_cents" >= 0)),
	CONSTRAINT "reference_price_checked_on" CHECK("reference_price"."checked_on" is date("reference_price"."checked_on"))
);
--> statement-breakpoint
CREATE TABLE `sales_check` (
	`card_number` text PRIMARY KEY NOT NULL,
	`checked_on` text NOT NULL,
	`missing_from` text,
	`missing_to` text,
	FOREIGN KEY (`card_number`) REFERENCES `card`(`number`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sales_check_checked_on" CHECK("sales_check"."checked_on" is date("sales_check"."checked_on")),
	CONSTRAINT "sales_check_missing" CHECK(("sales_check"."missing_from" is null and "sales_check"."missing_to" is null) or ("sales_check"."missing_from" <= "sales_check"."missing_to"))
);
--> statement-breakpoint
CREATE INDEX `sales_check_checked_on` ON `sales_check` (`checked_on`);--> statement-breakpoint
CREATE TABLE `unmatched_sale` (
	`id` text PRIMARY KEY NOT NULL,
	`card_number` text NOT NULL,
	`reason` text NOT NULL,
	`price_cents` integer NOT NULL,
	`shipping_cents` integer,
	`sold_on` text NOT NULL,
	`title` text NOT NULL,
	`provider` text NOT NULL,
	`provider_id` text NOT NULL,
	FOREIGN KEY (`card_number`) REFERENCES `card`(`number`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `unmatched_sale_card_number` ON `unmatched_sale` (`card_number`);--> statement-breakpoint
CREATE INDEX `unmatched_sale_sold_on` ON `unmatched_sale` (`sold_on`);--> statement-breakpoint
CREATE UNIQUE INDEX `unmatched_sale_provider_id` ON `unmatched_sale` (`provider`,`provider_id`);--> statement-breakpoint
ALTER TABLE `market_sale` ADD `shipping_cents` integer;