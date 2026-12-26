import type { Queue } from "@cloudflare/workers-types";
import type { Database, createDb } from "@poniglif/db";

/** What wrangler.jsonc and Wrangler secrets give the worker. */
export type JobsEnv = {
  DB: Parameters<typeof createDb>[0];
  JOBS: Pick<Queue<JobMessage>, "sendBatch">;
  /** "made-up" or "tcgpriceapi". */
  CATALOG_SOURCE?: string;
  /** How many of the provider's cards the catalog load may use a day. */
  CATALOG_CARDS_PER_DAY?: string;
  /** "true" once the provider allows us to show its pictures. */
  SHOW_PROVIDER_PICTURES?: string;
  TCGPRICEAPI_KEY?: string;
  /** "free" or "starter". */
  TCGPRICEAPI_PLAN?: string;
};

/** A piece of work in the queue. Keep it small, and send ids, not rows. */
export type JobMessage = { job: string } & Record<string, unknown>;

export type JobTools = {
  env: JobsEnv;
  db: Database;
  /** Puts more work in the queue. */
  send: (messages: JobMessage[]) => Promise<void>;
};

/**
 * One kind of work. Cloudflare can deliver a message twice, so doing the same
 * one again must be harmless.
 */
export type Job = {
  run: (message: JobMessage, tools: JobTools) => Promise<void>;
  /** Runs once after the last failed try, such as to mark a run as failed. */
  giveUp?: (
    message: JobMessage,
    error: unknown,
    tools: JobTools,
  ) => Promise<void>;
};
