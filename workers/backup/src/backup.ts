import { type RowCounts, dumpDatabase } from "./dump";
import type { BackupBucket, BackupDatabase } from "./platform";
import { uploadCompressed } from "./upload";

/** Saved next to each backup. A backup without one didn't finish. */
export type BackupSummary = {
  startedAt: string;
  finishedAt: string;
  rows: RowCounts;
};

type Options = { now?: () => Date; pageSize?: number };

/** One backup a day, named after the UTC day. A second one replaces it. */
export const backUpDatabase = async (
  db: BackupDatabase,
  bucket: BackupBucket,
  { now = () => new Date(), pageSize }: Options = {},
): Promise<RowCounts> => {
  const startedAt = now().toISOString();
  const name = `database/${startedAt.slice(0, 10)}`;
  const rows: RowCounts = {};
  await uploadCompressed(
    bucket,
    `${name}.sql.gz`,
    dumpDatabase(db, rows, pageSize),
  );

  const summary: BackupSummary = {
    startedAt,
    finishedAt: now().toISOString(),
    rows,
  };
  await bucket.put(`${name}.json`, JSON.stringify(summary, null, 2));
  return rows;
};
