import { type RowCounts, dumpDatabase } from "./dump";
import type { BackupBucket, BackupDatabase } from "./platform";
import { uploadCompressed } from "./upload";

/** Saved next to each backup. A backup without one didn't finish. */
export type BackupSummary = {
  /** The key of the data this summary belongs to. */
  file: string;
  startedAt: string;
  finishedAt: string;
  rows: RowCounts;
};

type Options = { now?: () => Date; pageSize?: number };

/**
 * The latest backup of a UTC day is the one its summary names. Each run has its
 * own data file, so one that fails halfway leaves the day's earlier one usable.
 */
export const backUpDatabase = async (
  db: BackupDatabase,
  bucket: BackupBucket,
  { now = () => new Date(), pageSize }: Options = {},
): Promise<RowCounts> => {
  const startedAt = now().toISOString();
  const day = startedAt.slice(0, 10);
  const file = `database/${startedAt.replaceAll(":", "-")}.sql.gz`;
  const rows: RowCounts = {};
  await uploadCompressed(bucket, file, dumpDatabase(db, rows, pageSize));

  const summary: BackupSummary = {
    file,
    startedAt,
    finishedAt: now().toISOString(),
    rows,
  };
  await bucket.put(`database/${day}.json`, JSON.stringify(summary, null, 2));
  return rows;
};
