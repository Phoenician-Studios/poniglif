// Fills a new, empty database from a nightly backup, checks it, and deletes the
// accounts that were deleted since. It never writes to a database that has tables.
// Usage: node scripts/restore-database.mjs <staging|production> <empty database> [YYYY-MM-DD]
//
// After going back in time with Cloudflare's own tool, use this to only delete
// those accounts again. It's the one case where the database isn't empty.
// Usage: node scripts/restore-database.mjs <staging|production> <database> deletions-only
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const [environment, target, choice] = process.argv.slice(2);
const deletionsOnly = choice === "deletions-only";
const chosenDay = deletionsOnly ? undefined : choice;
// Only for the tests, which restore on the same machine.
const { RESTORE_LOCAL_CONFIG: config, RESTORE_LOCAL_STATE: state } =
  process.env;

const stop = (message) => {
  console.error(`Stopped: ${message}`);
  process.exit(1);
};

const isDay = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text);
if (
  !["staging", "production"].includes(environment) ||
  !/^[\w-]+$/.test(target ?? "") ||
  (chosenDay && !isDay(chosenDay))
) {
  stop(
    "say what to restore and where, such as: node scripts/restore-database.mjs staging one-piece-restored 2026-12-26",
  );
}

const wranglerPath = fileURLToPath(
  new URL("../node_modules/.bin/wrangler", import.meta.url),
);
const bucket = `one-piece-${environment}-backups`;
const place = config
  ? ["--local", "--persist-to", state, "--config", config]
  : ["--remote"];
// Backups hold emails and password hashes, so they don't stay on this machine.
const folder = mkdtempSync(join(tmpdir(), "restore-"));
process.on("exit", () => rmSync(folder, { recursive: true, force: true }));

const wrangler = (...args) =>
  execFileSync(wranglerPath, [...args, ...place], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });

/** Runs one query and gives its rows. */
const query = (sql) => {
  const output = wrangler(
    ...["d1", "execute", target, "--yes", "--json", "--command", sql],
  );
  return JSON.parse(output.slice(output.indexOf("[")))[0].results;
};

const runFile = (path) =>
  wrangler("d1", "execute", target, "--yes", "--file", path);

/** The file's path, or undefined if the bucket doesn't have it. */
const download = (key) => {
  const path = join(folder, key.replaceAll("/", "-"));
  try {
    wrangler("r2", "object", "get", `${bucket}/${key}`, "--file", path);
    return path;
  } catch (error) {
    if (/key does not exist/i.test(`${error.stdout}${error.stderr}`)) return;
    throw error;
  }
};

const findBackup = () => {
  const today = Date.now();
  const days = chosenDay
    ? [chosenDay]
    : Array.from({ length: 31 }, (_, age) =>
        new Date(today - age * 86_400_000).toISOString().slice(0, 10),
      );
  for (const day of days) {
    const path = download(`database/${day}.json`);
    if (path) return { day, summary: JSON.parse(readFileSync(path, "utf8")) };
  }
  return stop(`${bucket} has no finished backup for ${days.join(", ")}.`);
};

const quoteName = (name) => `"${name.replaceAll('"', '""')}"`;

const restoreBackup = () => {
  const existing = query(
    "select name from sqlite_master where name not like 'sqlite\\_%' escape '\\' and name not like '\\_cf\\_%' escape '\\'",
  );
  if (existing.length > 0) {
    stop(`${target} isn't empty. Create a new database and restore into that.`);
  }

  const { day, summary } = findBackup();
  console.log(`Restoring the backup of ${day} into ${target}.`);

  const compressed = download(`database/${day}.sql.gz`);
  if (!compressed) stop(`${bucket} has no data for ${day}.`);
  const sqlPath = join(folder, "restore.sql");
  writeFileSync(sqlPath, gunzipSync(readFileSync(compressed)));
  runFile(sqlPath);

  const tables = Object.keys(summary.rows);
  const [restored] = query(
    `select ${tables.map((name) => `(select count(*) from ${quoteName(name)}) as ${quoteName(name)}`).join(", ")}`,
  );
  console.table(
    Object.fromEntries(
      tables.map((name) => [
        name,
        { backup: summary.rows[name], restored: restored[name] },
      ]),
    ),
  );
  const different = tables.filter(
    (name) => restored[name] !== summary.rows[name],
  );
  if (different.length > 0) {
    stop(`the row counts don't match for ${different.join(", ")}.`);
  }
  if (query("pragma foreign_key_check").length > 0) {
    stop("some rows refer to rows that don't exist.");
  }
  console.log("Every row count matches.");
};

const deleteAccountsAgain = () => {
  const listPath = download("deleted-accounts.json");
  const deletedIds = listPath
    ? JSON.parse(readFileSync(listPath, "utf8")).map(({ userId }) => userId)
    : [];
  if (deletedIds.length > 0) {
    const before = query("select count(*) as users from user")[0].users;
    const deletionsPath = join(folder, "deletions.sql");
    writeFileSync(
      deletionsPath,
      deletedIds
        .map(
          (id) => `delete from user where id = '${id.replaceAll("'", "''")}';`,
        )
        .join("\n"),
    );
    runFile(deletionsPath);
    const after = query("select count(*) as users from user")[0].users;
    console.log(`Deleted again: ${before - after} accounts.`);
  } else {
    console.log("No account was deleted since.");
  }
};

if (!deletionsOnly) restoreBackup();
deleteAccountsAgain();
console.log(`Done. ${target} is ready.`);
