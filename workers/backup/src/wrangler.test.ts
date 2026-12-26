import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { unstable_readConfig } from "wrangler";
import { DELETIONS_CRON } from "./handler";

const config = fileURLToPath(new URL("../wrangler.jsonc", import.meta.url));

// The names come from the infrastructure repository.
describe.each(["staging", "production"])("the %s settings", (env) => {
  const settings = unstable_readConfig({ config, env });

  it("use their own worker, database and private bucket", () => {
    expect(settings.name).toBe(`poniglif-backup-${env}`);
    expect(settings.d1_databases).toMatchObject([
      { binding: "DB", database_name: `one-piece-${env}` },
    ]);
    expect(settings.r2_buckets).toMatchObject([
      { binding: "BACKUPS", bucket_name: `one-piece-${env}-backups` },
    ]);
  });

  it("back up once a day, and save deleted accounts at the time the code knows", () => {
    expect(settings.triggers.crons).toHaveLength(2);
    expect(settings.triggers.crons).toContain(DELETIONS_CRON);
  });

  it("give the worker no address, and keep account details out", () => {
    expect(settings.workers_dev).toBe(false);
    expect(settings.preview_urls).toBe(false);
    expect(settings.routes ?? []).toEqual([]);
    expect(settings.account_id).toBeUndefined();
    expect(settings.d1_databases[0]?.database_id).toBeUndefined();
  });
});
