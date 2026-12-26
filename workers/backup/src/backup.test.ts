import { execFile } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { backUpDatabase } from "./backup";
import { DELETED_ACCOUNTS_KEY, saveDeletedAccounts } from "./deletions";
import type { BackupBucket, BackupDatabase } from "./platform";

const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url));

const migrations = path("../../../packages/db/migrations/");
const sampleData = path("../../../packages/db/sample-data.sql");
const restoreScript = path("../../../scripts/restore-database.mjs");

const folder = mkdtempSync(join(tmpdir(), "poniglif-backup-"));
const state = join(folder, "state");
const config = join(folder, "wrangler.json");
const NAMES = ["SOURCE", "RESTORED", "TOO_EARLY", "DELETIONS", "DAMAGED"];
const DAY = "2026-12-26";

type Env = Record<string, BackupDatabase> & { BACKUPS: Bucket };
type Bucket = BackupBucket & { delete: (key: string) => Promise<void> };
let env: Env;
let dispose: () => Promise<void>;

const run = (sql: string, name = "SOURCE") => env[name]!.prepare(sql).all();
const rowsOf = async (table: string, name = "SOURCE") =>
  (await env[name]!.prepare(`select * from "${table}"`).all()).results.sort(
    (a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1),
  );

const restore = (...args: string[]) =>
  new Promise<{ ok: boolean; output: string }>((resolve) =>
    execFile(
      process.execPath,
      [restoreScript, ...args],
      {
        env: {
          ...process.env,
          RESTORE_LOCAL_CONFIG: config,
          RESTORE_LOCAL_STATE: state,
        },
      },
      (error, stdout, stderr) =>
        resolve({ ok: !error, output: stdout + stderr }),
    ),
  );

const at = (time: string) => () => new Date(`${DAY}T${time}Z`);

beforeAll(async () => {
  writeFileSync(
    config,
    JSON.stringify({
      name: "backup-test",
      compatibility_date: "2026-12-17",
      d1_databases: NAMES.map((name) => ({
        binding: name,
        database_name: name.toLowerCase().replace("_", "-"),
        database_id: name.toLowerCase(),
      })),
      r2_buckets: [
        { binding: "BACKUPS", bucket_name: "one-piece-staging-backups" },
      ],
    }),
  );
  const proxy = await getPlatformProxy<Env>({
    configPath: config,
    persist: { path: join(state, "v3") },
  });
  env = proxy.env;
  dispose = proxy.dispose;

  const statements = readdirSync(migrations)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .flatMap((name) =>
      readFileSync(join(migrations, name), "utf8").split(
        "--> statement-breakpoint",
      ),
    );
  await env.SOURCE!.batch(statements.map((sql) => env.SOURCE!.prepare(sql)));
  // One statement per blank-line-separated block or line end.
  const sample = readFileSync(sampleData, "utf8")
    .split(/;\s*\n/)
    .filter((sql) => sql.replace(/^\s*--.*$/gm, "").trim());
  await env.SOURCE!.batch(sample.map((sql) => env.SOURCE!.prepare(sql)));
}, 60_000);

afterAll(async () => {
  await dispose?.();
  rmSync(folder, { recursive: true, force: true });
});

describe("a backup", () => {
  it("restores every row exactly as it was, whatever is in it", async () => {
    await run(
      `insert into user (id, name, email) values ('odd', 'It''s; "odd"' || char(10) || '-- ünï 🏴‍☠️' || char(0) || 'after zero', 'odd@example.com')`,
    );
    await run(
      `insert into session (id, user_id, token, expires_at) values ('s', 'odd', 'live-token', 1)`,
    );
    const counts = await backUpDatabase(env.SOURCE!, env.BACKUPS, {
      now: at("09:00"),
      pageSize: 4, // So that every large table takes several pages.
    });
    expect(counts.market_sale).toBeGreaterThan(8);
    expect(counts.session).toBe(0);

    const result = await restore("staging", "restored", DAY);
    expect(result.output).toContain("Every row count matches.");
    expect(result.ok).toBe(true);

    for (const table of Object.keys(counts)) {
      expect(await rowsOf(table, "RESTORED"), table).toEqual(
        table === "session" ? [] : await rowsOf(table),
      );
    }
    // Values can look the same and still differ, so compare the bytes too.
    const bytes = `select hex(name) as name from user where id = 'odd'`;
    expect((await env.RESTORED!.prepare(bytes).all()).results).toEqual(
      (await run(bytes)).results,
    );
    const schema = `select type, name, sql from sqlite_master where name not like 'sqlite_%' and name not like '_cf_%' order by type, name`;
    expect(await run(schema, "RESTORED").then((r) => r.results)).toEqual(
      await run(schema).then((r) => r.results),
    );
  }, 60_000);

  it("is never restored over a database that has something in it", async () => {
    const before = await rowsOf("user");
    const result = await restore("staging", "source", DAY);

    expect(result.ok).toBe(false);
    expect(result.output).toContain("isn't empty");
    expect(await rowsOf("user")).toEqual(before);
  }, 60_000);

  it("can't be restored for a day without a finished backup", async () => {
    const result = await restore("staging", "too-early", "2026-12-01");

    expect(result.ok).toBe(false);
    expect(result.output).toContain("no finished backup for 2026-12-01");
  }, 60_000);

  it("isn't trusted when rows are missing", async () => {
    await backUpDatabase(env.SOURCE!, env.BACKUPS, { now: at("09:00") });
    const file = await env.BACKUPS.get(`database/${DAY}.json`);
    const summary = JSON.parse(await file!.text());
    summary.rows.user += 1;
    await env.BACKUPS.put(`database/${DAY}.json`, JSON.stringify(summary));
    const result = await restore("staging", "damaged", DAY);

    expect(result.ok).toBe(false);
    expect(result.output).toContain("row counts don't match for user");
  }, 60_000);

  it("keeps the day's earlier one usable when a second one fails at the end", async () => {
    const now = (time: string) => ({ now: at(time) });
    await backUpDatabase(env.SOURCE!, env.BACKUPS, now("09:00"));
    const summary = async () =>
      JSON.parse(await (await env.BACKUPS.get(`database/${DAY}.json`))!.text());
    const first = await summary();
    const failing: BackupBucket = {
      get: (key) => env.BACKUPS.get(key),
      createMultipartUpload: (key) => env.BACKUPS.createMultipartUpload(key),
      put: async () => {
        throw new Error("Storage went away");
      },
    };
    await expect(
      backUpDatabase(env.SOURCE!, failing, now("10:00")),
    ).rejects.toThrow("went away");

    expect(await summary()).toEqual(first);
    expect(first.file).toBe(`database/${DAY}T09-00-00.000Z.sql.gz`);
    expect(await env.BACKUPS.get(first.file)).not.toBeNull();
  });

  it("leaves no file behind when it fails", async () => {
    const day = "2026-12-20";
    const broken: BackupDatabase = {
      prepare: (sql) => env.SOURCE!.prepare(sql),
      batch: async () => {
        throw new Error("The database went away");
      },
    };
    await expect(
      backUpDatabase(broken, env.BACKUPS, {
        now: () => new Date(`${day}T09:00Z`),
      }),
    ).rejects.toThrow("went away");

    expect(
      await env.BACKUPS.get(`database/${day}T09-00-00.000Z.sql.gz`),
    ).toBeNull();
    expect(await env.BACKUPS.get(`database/${day}.json`)).toBeNull();
  });
});

describe("accounts deleted after the backup", () => {
  beforeEach(async () => {
    await run(`delete from deleted_account`);
    await env.BACKUPS.delete(DELETED_ACCOUNTS_KEY);
  });

  const addCollector = (id: string) =>
    run(
      `insert into user (id, name, email) values ('${id}', 'Test', '${id}@example.com')`,
    );
  const savedIds = async () => {
    const file = await env.BACKUPS.get(DELETED_ACCOUNTS_KEY);
    const saved = file ? JSON.parse(await file.text()) : [];
    return saved.map((account: { userId: string }) => account.userId);
  };

  it("are deleted again after a restore, with their collection", async () => {
    await addCollector("leaver");
    const [printing] = (await rowsOf("printing")) as { id: string }[];
    await run(
      `insert into purchase (id, user_id, printing_id, quantity, remaining_quantity, purchased_on) values ('left', 'leaver', '${printing!.id}', 1, 1, '2026-12-01')`,
    );
    await backUpDatabase(env.SOURCE!, env.BACKUPS, { now: at("09:00") });
    await run(`delete from user where id = 'leaver'`);
    await saveDeletedAccounts(env.SOURCE!, env.BACKUPS);

    const result = await restore("staging", "deletions", DAY);
    expect(result.output).toContain("Deleted again: 1 accounts.");
    const ids = (rows: unknown[]) =>
      (rows as { id: string }[]).map((r) => r.id);
    expect(ids(await rowsOf("user", "DELETIONS"))).toEqual(
      ids(await rowsOf("user")),
    );
    expect(ids(await rowsOf("purchase", "DELETIONS"))).not.toContain("left");

    // Cloudflare's own way back in time brings the account back too.
    await env.DELETIONS!.batch([
      env.DELETIONS!.prepare(
        `insert into user (id, name, email) values ('leaver', 'Test', 'leaver@example.com')`,
      ),
    ]);
    const again = await restore("staging", "deletions", "deletions-only");
    expect(again.output).toContain("Deleted again: 1 accounts.");
    expect(ids(await rowsOf("user", "DELETIONS"))).not.toContain("leaver");
  }, 60_000);

  it("stay on the list when the database forgets them", async () => {
    await addCollector("first");
    await addCollector("second");
    await run(`delete from user where id = 'first'`);
    await saveDeletedAccounts(env.SOURCE!, env.BACKUPS);
    await run(`delete from deleted_account`);
    await run(`delete from user where id = 'second'`);
    await saveDeletedAccounts(env.SOURCE!, env.BACKUPS);

    expect(await savedIds()).toEqual(["first", "second"]);
  });

  it("leave the list once no backup has them", async () => {
    await addCollector("old");
    await run(`delete from user where id = 'old'`);
    await saveDeletedAccounts(env.SOURCE!, env.BACKUPS);
    const later = Date.now() + 36 * 24 * 60 * 60 * 1000;
    await saveDeletedAccounts(env.SOURCE!, env.BACKUPS, later);
    expect(await rowsOf("deleted_account")).toEqual([]);

    await run(
      `insert into deleted_account (user_id, deleted_at) values ('new', ${later})`,
    );
    await saveDeletedAccounts(env.SOURCE!, env.BACKUPS, later);
    expect(await savedIds()).toEqual(["new"]);
  });
});
