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

/** Whether a run is under way. An older one that never ended has died. */
export const isJobRunning = async (
  db: Database,
  job: string,
  longestRunMs: number,
): Promise<boolean> => {
  const [run] = await db
    .select({ id: jobRun.id })
    .from(jobRun)
    .where(
      and(
        eq(jobRun.job, job),
        eq(jobRun.status, "running"),
        gt(jobRun.startedAt, new Date(Date.now() - longestRunMs)),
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
