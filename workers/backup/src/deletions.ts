import type { BackupBucket, BackupDatabase } from "./platform";

/** Longer than the 30 days a backup is kept. */
const KEEP_DAYS = 35;

export const DELETED_ACCOUNTS_KEY = "deleted-accounts.json";

export type DeletedAccount = { userId: string; deletedAt: number };

/**
 * Copies the list of deleted accounts out of the database, so that it's still
 * there if the database is lost. A restore then deletes them again. The list
 * holds random ids and times, never a name or an email.
 */
export const saveDeletedAccounts = async (
  db: BackupDatabase,
  bucket: BackupBucket,
  now = Date.now(),
): Promise<void> => {
  const { results: inDatabase } = await db
    .prepare(
      `select user_id as userId, deleted_at as deletedAt from deleted_account order by deleted_at`,
    )
    .all<DeletedAccount>();
  if (inDatabase.length === 0) return;

  // The file can know more than the database, for example after a restore.
  const file = await bucket.get(DELETED_ACCOUNTS_KEY);
  const saved: DeletedAccount[] = file ? JSON.parse(await file.text()) : [];
  const savedIds = new Set(saved.map(({ userId }) => userId));
  const added = inDatabase.filter(({ userId }) => !savedIds.has(userId));
  const oldest = now - KEEP_DAYS * 24 * 60 * 60 * 1000;

  if (added.length > 0) {
    const all = [...saved, ...added].filter((a) => a.deletedAt >= oldest);
    await bucket.put(DELETED_ACCOUNTS_KEY, JSON.stringify(all));
  }
  await db
    .prepare(`delete from deleted_account where deleted_at < ?`)
    .bind(oldest)
    .all();
};
