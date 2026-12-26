CREATE TABLE `job_run` (
	`id` text PRIMARY KEY NOT NULL,
	`job` text NOT NULL,
	`status` text DEFAULT 'running' NOT NULL,
	`started_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`finished_at` integer,
	`error_type` text,
	`details` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `job_run_job_status` ON `job_run` (`job`,`status`,`started_at`);--> statement-breakpoint
CREATE TABLE `provider_usage` (
	`provider` text NOT NULL,
	`month` text NOT NULL,
	`requests` integer NOT NULL,
	PRIMARY KEY(`provider`, `month`),
	CONSTRAINT "provider_usage_requests" CHECK(typeof("provider_usage"."requests") = 'integer' and "provider_usage"."requests" >= 0)
);
