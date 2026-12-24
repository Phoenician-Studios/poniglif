import { execFile } from "node:child_process";
import { type RequestListener, type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, test } from "vitest";

const servers: Server[] = [];

const serve = async (listener: RequestListener) => {
  const server = createServer(listener);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

const LOGIN =
  "https://team.cloudflareaccess.com/cdn-cgi/access/login/site.test?kid=private";

const gated: RequestListener = (_, response) =>
  response.writeHead(302, { location: LOGIN }).end();

const cloudflare =
  (subdomain: object, seen: string[] = []): RequestListener =>
  (request, response) => {
    seen.push(`${request.headers.authorization} ${request.url}`);
    response.end(JSON.stringify({ success: true, result: subdomain }));
  };

const off = { enabled: false, previews_enabled: false };

const check = async (site: string, api: string) =>
  new Promise<{ ok: boolean; output: string }>((resolve) =>
    execFile(
      process.execPath,
      ["scripts/check-private.mjs", site, "my-worker"],
      {
        env: {
          CLOUDFLARE_API_TOKEN: "test-token",
          CLOUDFLARE_ACCOUNT_ID: "test-account",
          CLOUDFLARE_API_BASE_URL: api,
          CHECK_ATTEMPTS: "3",
          CHECK_WAIT_MS: "10",
        },
      },
      (error, stdout, stderr) =>
        resolve({ ok: !error, output: stdout + stderr }),
    ),
  );

test("passes when outsiders are sent to the team sign-in", async () => {
  const seen: string[] = [];
  const result = await check(
    await serve(gated),
    await serve(cloudflare(off, seen)),
  );

  expect(result.output).toContain("private");
  expect(result.ok).toBe(true);
  expect(seen).toEqual([
    "Bearer test-token /accounts/test-account/workers/scripts/my-worker/subdomain",
  ]);
  expect(result.output).not.toContain("team.cloudflareaccess.com");
});

test.each<[string, RequestListener]>([
  ["opens for anyone", (_, response) => response.end("hello")],
  [
    "redirects somewhere else",
    (_, response) =>
      response
        .writeHead(302, { location: "https://cloudflareaccess.com.evil.test" })
        .end(),
  ],
  ["refuses by itself", (_, response) => response.writeHead(403).end()],
  [
    "only protects its home page",
    (request, response) =>
      request.url === "/" ? gated(request, response) : response.end("{}"),
  ],
])("fails when the site %s", async (_, site) => {
  const result = await check(await serve(site), await serve(cloudflare(off)));

  expect(result.ok).toBe(false);
});

test.each([
  ["workers.dev", { enabled: true, previews_enabled: false }],
  ["preview", { enabled: false, previews_enabled: true }],
  ["unknown", {}],
])("fails when the %s address is on", async (_, subdomain) => {
  const result = await check(
    await serve(gated),
    await serve(cloudflare(subdomain)),
  );

  expect(result.ok).toBe(false);
});

test("waits for a new address to start working", async () => {
  let calls = 0;
  const site = await serve((request, response) => {
    calls += 1;
    if (calls < 3) response.writeHead(522).end();
    else gated(request, response);
  });

  expect((await check(site, await serve(cloudflare(off)))).ok).toBe(true);
});

test("fails when the address never starts working", async () => {
  const site = await serve((_, response) => response.writeHead(522).end());

  expect((await check(site, await serve(cloudflare(off)))).ok).toBe(false);
});
