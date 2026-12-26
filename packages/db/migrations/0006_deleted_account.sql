CREATE TABLE `deleted_account` (
	`user_id` text PRIMARY KEY NOT NULL,
	`deleted_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER `remember_deleted_account` AFTER DELETE ON `user` BEGIN
	INSERT OR REPLACE INTO `deleted_account` (`user_id`) VALUES (old.`id`);
END;
