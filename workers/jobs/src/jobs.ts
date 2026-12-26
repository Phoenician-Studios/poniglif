import type { Job, JobMessage } from "./job";
import { loadCatalog, loadCatalogSets } from "./load-catalog";
import { DAILY_SALES, SALES_JOBS } from "./sales/jobs";

/** Every kind of work the queue can hold, by the name in its message. */
export const JOBS: Record<string, Job> = {
  "load-catalog": loadCatalog,
  "load-catalog-sets": loadCatalogSets,
  ...SALES_JOBS,
};

/**
 * What to put in the queue at each time. The times are in UTC, and must also be
 * in wrangler.jsonc.
 */
export const SCHEDULE: Record<string, JobMessage[]> = {
  "15 3 * * *": [{ job: "load-catalog" }],
  "15 6 * * *": [{ job: DAILY_SALES }],
};
