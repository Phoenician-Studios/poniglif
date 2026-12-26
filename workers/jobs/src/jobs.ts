import type { Job, JobMessage } from "./job";

/** Every kind of work the queue can hold, by the name in its message. */
export const JOBS: Record<string, Job> = {};

/**
 * What to put in the queue at each time. The times are in UTC, and must also be
 * in wrangler.jsonc for every environment.
 */
export const SCHEDULE: Record<string, JobMessage[]> = {};
