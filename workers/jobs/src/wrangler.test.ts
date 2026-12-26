import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { unstable_readConfig } from "wrangler";
import { MOST_RETRIES } from "./handler";
import { SCHEDULE } from "./jobs";

const config = fileURLToPath(new URL("../wrangler.jsonc", import.meta.url));

// The names come from the infrastructure repository.
describe.each(["staging", "production"])("the %s settings", (env) => {
  const settings = unstable_readConfig({ config, env });

  it("use their own worker, database and queues", () => {
    expect(settings.name).toBe(`poniglif-jobs-${env}`);
    expect(settings.d1_databases).toMatchObject([
      { binding: "DB", database_name: `one-piece-${env}` },
    ]);
    expect(settings.queues.producers).toMatchObject([
      { binding: "JOBS", queue: `one-piece-${env}-jobs` },
    ]);
    expect(settings.queues.consumers).toMatchObject([
      {
        queue: `one-piece-${env}-jobs`,
        dead_letter_queue: `one-piece-${env}-jobs-dlq`,
        max_concurrency: 1,
      },
    ]);
  });

  it("try as often as the code expects", () => {
    expect(settings.queues.consumers?.[0]?.max_retries).toBe(MOST_RETRIES);
  });

  it("start every scheduled job", () => {
    expect([...(settings.triggers.crons ?? [])].sort()).toEqual(
      Object.keys(SCHEDULE).sort(),
    );
  });

  it("give the worker no address", () => {
    expect(settings.workers_dev).toBe(false);
    expect(settings.preview_urls).toBe(false);
    expect(settings.routes ?? []).toEqual([]);
  });

  it("keep account details out of this public repository", () => {
    expect(settings.account_id).toBeUndefined();
    expect(settings.d1_databases[0]?.database_id).toBeUndefined();
  });
});
