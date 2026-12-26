# Restore the database

Two things protect the database:

- **Cloudflare's Time Travel** takes a database back to any minute in the last 30 days (7 days on the free plan). Use it when the data is wrong but the database still exists.
- **Our nightly backup** is a separate copy in private storage. Use it when the database itself is gone, or to look at old data without touching the real one.

Both bring back accounts that people have deleted since. The last step of each way below deletes them again, so never skip it.

## Before you start

1. Get the code and run `npm install`.
2. Run `npx wrangler login` and choose the One Piece account. You need access to its databases and R2 storage.
3. Run `export CLOUDFLARE_ACCOUNT_ID=<the One Piece account id>`. It's in the address of the Cloudflare dashboard.

The commands below are for the test site. For the public site, write `production` instead of `staging`.

## Practice, or look at old data

This doesn't touch the real database.

1. Create an empty database:

   ```sh
   npx wrangler d1 create one-piece-practice
   ```

   If Wrangler offers to add it to a config file, say no.

2. Fill it from the latest backup. For another day, add its date, such as `2026-12-26`, at the end.

   ```sh
   node scripts/restore-database.mjs staging one-piece-practice
   ```

   It prints the number of rows in each table, in the backup and after the restore. It must end with "Every row count matches", the number of accounts it deleted again, and "Done".

3. Delete the practice database, because it holds people's emails:

   ```sh
   npx wrangler d1 delete one-piece-practice
   ```

The script refuses to fill a database that already has tables.

## The data is wrong

This replaces the real data, and everything saved after the chosen time is lost.

1. Choose the last minute when everything was right, in UTC, and go back to it:

   ```sh
   npx wrangler d1 time-travel restore one-piece-staging --timestamp=2026-12-26T08:00:00Z
   ```

   It prints a bookmark. Keep it, because it can undo this step.

2. Delete the accounts that were deleted since:

   ```sh
   node scripts/restore-database.mjs staging one-piece-staging deletions-only
   ```

## The database is gone

1. In the private infrastructure repository, plan and apply the project. OpenTofu creates an empty database with the same name.
2. Fill it:

   ```sh
   node scripts/restore-database.mjs staging one-piece-staging
   ```

3. Run the "Deploy the test site" workflow on `main`, which connects the site and the backup worker to the new database. If it stops because it can't find the old database, add the new one's `database_id` next to `database_name` in `apps/web/wrangler.jsonc` and in the other workers' `wrangler.jsonc`, merge that, and deploy again.

Nobody has practiced steps 1 and 3, because that would mean deleting a real database.

## What a backup holds

- `workers/backup` makes one every night at 09:00 UTC, in the bucket `one-piece-staging-backups`. The bucket deletes files after 30 days.
- `database/<day and time>.sql.gz` is the whole database as SQL. `database/<day>.json` names the day's latest finished one and has its row counts. It's written last, so a day without it has no finished backup.
- `session`, `verification` and `rate_limit` are empty in a backup, because a copy of those rows could let someone into an account. After a restore, everyone signs in again.
- `deleted-accounts.json` lists the ids of deleted accounts. It's updated every five minutes, so if the database is lost, a deletion from its last five minutes can be missed.

## When a backup fails

Every day at about 10:23 UTC, the "Check the nightly jobs" workflow opens a GitHub issue if the backup failed or didn't run. The issue closes by itself after the next good backup.

To find out why, open the `poniglif-backup-staging` worker in Cloudflare and look at its logs around 09:00 UTC.
