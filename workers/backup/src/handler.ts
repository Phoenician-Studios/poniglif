import type { ScheduledController } from "@cloudflare/workers-types";
import { createDb, finishJobRun, startJobRun } from "@poniglif/db";
import { type WriteEntry, withLogDetails } from "@poniglif/logging";
import { backUpDatabase } from "./backup";
import { saveDeletedAccounts } from "./deletions";
import type { BackupBucket, BackupDatabase } from "./platform";

export type BackupEnv = {
  DB: BackupDatabase & Parameters<typeof createDb>[0];
  BACKUPS: BackupBucket;
};

/** The same text as in wrangler.jsonc. At any other time, a backup is made. */
export const DELETIONS_CRON = "*/5 * * * *";

/** scripts/check-jobs.mjs looks for this name in the job_run table. */
const JOB = "backup";

export const createHandler = (writeEntry: WriteEntry) => {
  const backUp = async (env: BackupEnv) => {
    const db = createDb(env.DB);
    const run = await startJobRun(db, JOB);
    try {
      await saveDeletedAccounts(env.DB, env.BACKUPS);
      const rows = await backUpDatabase(env.DB, env.BACKUPS);
      await finishJobRun(db, run, { details: { rows } });
      writeEntry("info", { event: "job", job: JOB, result: "done" });
    } catch (error) {
      console.error(error);
      await finishJobRun(db, run, { error });
      throw error;
    }
  };

  return {
    scheduled: ({ cron }: Pick<ScheduledController, "cron">, env: BackupEnv) =>
      withLogDetails({ job: JOB }, () =>
        cron === DELETIONS_CRON
          ? saveDeletedAccounts(env.DB, env.BACKUPS)
          : backUp(env),
      ),
  };
};
