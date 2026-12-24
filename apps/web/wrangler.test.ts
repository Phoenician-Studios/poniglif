import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { unstable_readConfig } from "wrangler";

const config = fileURLToPath(new URL("./wrangler.jsonc", import.meta.url));

// The names come from the infrastructure repository.
describe.each([
  ["staging", "poniglif-web-staging", "one-piece-staging"],
  ["production", "poniglif-web-production", "one-piece-production"],
])("the %s settings", (env, worker, database) => {
  const settings = unstable_readConfig({ config, env });

  it("use their own worker and database", () => {
    expect(settings.name).toBe(worker);
    expect(settings.d1_databases).toMatchObject([
      { binding: "DB", database_name: database },
    ]);
    expect(settings.d1_databases[0]?.migrations_dir).toBe(
      "../../packages/db/migrations",
    );
  });

  it("turn off the addresses that would bypass Cloudflare Access", () => {
    expect(settings.workers_dev).toBe(false);
    expect(settings.preview_urls).toBe(false);
  });

  it("keep logs, without Cloudflare's copy of each request", () => {
    expect(settings.observability?.enabled).toBe(true);
    expect(settings.observability?.logs?.invocation_logs).toBe(false);
  });

  it("remove query strings from the address Cloudflare adds to each log", () => {
    expect(settings.observability).toMatchObject({ redact_query_string: true });
  });

  it("keep account details out of this public repository", () => {
    expect(settings.account_id).toBeUndefined();
    expect(settings.d1_databases[0]?.database_id).toBeUndefined();
    expect(settings.routes ?? []).toEqual([]);
  });
});

it.each([
  ["staging", { SHOW_EXAMPLES: "true" }],
  ["production", {}],
])("the %s settings show the examples only for testing", (env, vars) => {
  expect(unstable_readConfig({ config, env }).vars).toEqual(vars);
});
