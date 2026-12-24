import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPlatformProxy } from "wrangler";
import { type Database, createDb } from "../index";

const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url));

const migrations = path("../../migrations/");

/** A new local D1 database with every table and no rows, for tests. */
export const openEmptyDatabase = async (): Promise<{
  db: Database;
  close: () => Promise<void>;
}> => {
  const stateDir = mkdtempSync(join(tmpdir(), "poniglif-test-"));
  const { env, dispose } = await getPlatformProxy<{
    DB: Parameters<typeof createDb>[0] & D1Migratable;
  }>({
    configPath: path("../../../../apps/web/wrangler.jsonc"),
    persist: { path: stateDir },
  });

  const statements = readdirSync(migrations)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .flatMap((name) =>
      readFileSync(join(migrations, name), "utf8").split(
        "--> statement-breakpoint",
      ),
    );
  await env.DB.batch(statements.map((sql) => env.DB.prepare(sql)));

  return {
    db: createDb(env.DB),
    close: async () => {
      await dispose();
      rmSync(stateDir, { recursive: true, force: true });
    },
  };
};

type D1Migratable = {
  prepare: (sql: string) => unknown;
  batch: (statements: unknown[]) => Promise<unknown>;
};
