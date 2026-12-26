import { and, eq, gt, sql } from "drizzle-orm";
import type { Database } from "./index";
import { jobRun } from "./schema";

type JobDetails = Record<string, unknown>;

/** Records that a job started, and gives the id to finish it with. */
export const startJobRun = async (
  db: Database,
  job: string,
  details: JobDetails = {},
): Promise<string> => {
  const [run] = await db
    .insert(jobRun)
    .values({ job, details })
    .returning({ id: jobRun.id });
  return run!.id;
};

/** Shows that a long run is still going, and what it did so far. */
export const recordJobProgress = async (
  db: Database,
  id: string,
  details: JobDetails,
): Promise<void> => {
  const progress = JSON.stringify({ ...details, progressAt: Date.now() });
  await db
    .update(jobRun)
    .set({ details: sql`json_patch(${jobRun.details}, ${progress})` })
    .where(and(eq(jobRun.id, id), eq(jobRun.status, "running")));
};

/**
 * Whether a run is under way. One that never ended has died if it started, and
 * last recorded progress, longer ago than the longest pause.
 */
export const isJobRunning = async (
  db: Database,
  job: string,
  longestPauseMs: number,
): Promise<boolean> => {
  const [run] = await db
    .select({ id: jobRun.id })
    .from(jobRun)
    .where(
      and(
        eq(jobRun.job, job),
        eq(jobRun.status, "running"),
        gt(
          sql`max(${jobRun.startedAt}, coalesce(${jobRun.details} ->> 'progressAt', 0))`,
          Date.now() - longestPauseMs,
        ),
      ),
    )
    .limit(1);
  return run !== undefined;
};

type JobResult = {
  /** Added to the details from the start of the run. */
  details?: JobDetails;
  /** What went wrong. Without it, the run succeeded. */
  error?: unknown;
};

const typeOf = (error: unknown): string =>
  error instanceof Error ? error.name : "Error";

/** Records how a run ended. A run that already ended stays as it is. */
export const finishJobRun = async (
  db: Database,
  id: string,
  { details = {}, error }: JobResult = {},
): Promise<void> => {
  const hasFailed = error !== undefined;
  await db
    .update(jobRun)
    .set({
      status: hasFailed ? "failed" : "succeeded",
      finishedAt: new Date(),
      errorType: hasFailed ? typeOf(error) : null,
      details: sql`json_patch(${jobRun.details}, ${JSON.stringify(details)})`,
    })
    .where(and(eq(jobRun.id, id), eq(jobRun.status, "running")));
};
