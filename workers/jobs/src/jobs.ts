import type { Job, JobMessage } from "./job";
import { loadCatalog, loadCatalogSets } from "./load-catalog";

/** Every kind of work the queue can hold, by the name in its message. */
export const JOBS: Record<string, Job> = {
  "load-catalog": loadCatalog,
  "load-catalog-sets": loadCatalogSets,
};

/**
 * What to put in the queue at each time. The times are in UTC, and must also be
 * in wrangler.jsonc.
 */
export const SCHEDULE: Record<string, JobMessage[]> = {
  "15 3 * * *": [{ job: "load-catalog" }],
};
