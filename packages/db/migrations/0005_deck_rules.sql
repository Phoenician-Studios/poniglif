CREATE TABLE `card_deck_rule` (
	`id` integer PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`card_number` text NOT NULL,
	`block` integer,
	`cost` integer,
	`card_type` text,
	`trait` text,
	`starts_on` text NOT NULL,
	`ends_on` text,
	`source` text NOT NULL,
	CONSTRAINT "card_deck_rule_starts_on" CHECK("card_deck_rule"."starts_on" is date("card_deck_rule"."starts_on")),
	CONSTRAINT "card_deck_rule_ends_on" CHECK("card_deck_rule"."ends_on" is date("card_deck_rule"."ends_on"))
);
--> statement-breakpoint
CREATE TABLE `card_restriction` (
	`id` integer PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`card_number` text NOT NULL,
	`other_card_number` text,
	`copies` integer,
	`starts_on` text NOT NULL,
	`ends_on` text,
	`source` text NOT NULL,
	CONSTRAINT "card_restriction_starts_on" CHECK("card_restriction"."starts_on" is date("card_restriction"."starts_on")),
	CONSTRAINT "card_restriction_ends_on" CHECK("card_restriction"."ends_on" is date("card_restriction"."ends_on"))
);
--> statement-breakpoint
CREATE TABLE `deck_rules_check` (
	`checked_on` text PRIMARY KEY NOT NULL,
	CONSTRAINT "deck_rules_check_checked_on" CHECK("deck_rules_check"."checked_on" is date("deck_rules_check"."checked_on"))
);
--> statement-breakpoint
CREATE TABLE `format_rule` (
	`id` integer PRIMARY KEY NOT NULL,
	`format` text NOT NULL,
	`lowest_block` integer,
	`starts_on` text NOT NULL,
	`ends_on` text,
	`source` text NOT NULL,
	CONSTRAINT "format_rule_starts_on" CHECK("format_rule"."starts_on" is date("format_rule"."starts_on")),
	CONSTRAINT "format_rule_ends_on" CHECK("format_rule"."ends_on" is date("format_rule"."ends_on"))
);
