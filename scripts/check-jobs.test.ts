import { execFile } from "node:child_process";
import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, test } from "vitest";

const servers: Server[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

type Run = {
  job?: string;
  status: string;
  started_at: number;
  error_type?: string | null;
};
type Issue = { number: number; title: string };
type Call = { method: string; path: string; body: Record<string, unknown> };

const hoursAgo = (hours: number) => Date.now() - hours * 3_600_000;
const TITLE = "The backup job needs attention (one-piece-staging)";

/** Plays both Cloudflare and GitHub, and runs the check against them. */
const check = async (
  runs: Run[],
  openIssues: Issue[] = [],
  deployJobs = "",
) => {
  const changes: Call[] = [];
  const server = createServer(async (request, response) => {
    let text = "";
    for await (const chunk of request) text += chunk;
    const body = text ? JSON.parse(text) : {};
    const { method = "", url: path = "" } = request;
    const answer = (value: unknown) => response.end(JSON.stringify(value));

    if (path.includes("/query")) {
      const statuses: string[] = body.params.slice(1);
      const matching = runs
        .filter(
          ({ job = "backup", status }) =>
            job === body.params[0] && statuses.includes(status),
        )
        .sort((a, b) => b.started_at - a.started_at);
      return answer({ result: [{ results: matching.slice(0, 1) }] });
    }
    if (path.includes("/d1/database")) {
      return answer({ result: [{ name: "one-piece-staging", uuid: "db" }] });
    }
    if (method === "GET") {
      return answer(path.includes("creator=github-actions") ? openIssues : []);
    }
    changes.push({ method, path, body });
    answer({});
  });
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const ok = await new Promise<boolean>((resolve) =>
    execFile(
      process.execPath,
      ["scripts/check-jobs.mjs", "one-piece-staging"],
      {
        env: {
          CLOUDFLARE_API_TOKEN: "test",
          CLOUDFLARE_ACCOUNT_ID: "test",
          CLOUDFLARE_API_BASE_URL: address,
          GITHUB_TOKEN: "test",
          GITHUB_REPOSITORY: "o/r",
          GITHUB_API_URL: address,
          ISSUE_ASSIGNEE: "someone",
          DEPLOY_JOBS: deployJobs,
        },
      },
      (error) => resolve(!error),
    ),
  );
  expect(ok).toBe(true);
  return changes;
};

test("says nothing when the last run worked", async () => {
  expect(
    await check([
      { status: "succeeded", started_at: hoursAgo(1) },
      { status: "failed", started_at: hoursAgo(25), error_type: "Error" },
    ]),
  ).toEqual([]);
});

test.each<[string, Run[], string]>([
  [
    "failed",
    [
      { status: "failed", started_at: hoursAgo(1), error_type: "D1Error" },
      { status: "succeeded", started_at: hoursAgo(25) },
    ],
    "failed with D1Error",
  ],
  [
    "didn't run",
    [{ status: "succeeded", started_at: hoursAgo(25.4) }],
    "more than 24 hours ago",
  ],
  [
    "never finished",
    [{ status: "running", started_at: hoursAgo(1) }],
    "never finished",
  ],
])("opens an issue when the job %s", async (_, runs, reason) => {
  expect(await check(runs)).toEqual([
    {
      method: "POST",
      path: "/repos/o/r/issues",
      body: {
        title: TITLE,
        body: expect.stringContaining(reason),
        assignees: ["someone"],
      },
    },
  ]);
});

test("adds to the open issue instead of opening another", async () => {
  const changes = await check([], [{ number: 7, title: TITLE }]);

  expect(changes.map(({ method, path }) => `${method} ${path}`)).toEqual([
    "POST /repos/o/r/issues/7/comments",
  ]);
});

test("closes the issue once the job works again", async () => {
  const changes = await check(
    [{ status: "succeeded", started_at: hoursAgo(1) }],
    [{ number: 7, title: TITLE }],
  );

  expect(changes.at(-1)).toEqual({
    method: "PATCH",
    path: "/repos/o/r/issues/7",
    body: { state: "closed" },
  });
});

test("watches the jobs worker's jobs only once it's deployed", async () => {
  const backup = { status: "succeeded", started_at: hoursAgo(1) };
  const sales = { ...backup, job: "daily-sales", started_at: hoursAgo(31) };
  const cards = { ...backup, job: "load-catalog", started_at: hoursAgo(73) };
  const runs = [backup, sales, cards];

  expect(await check(runs)).toEqual([]);
  expect(await check(runs, [], "true")).toMatchObject([
    {
      path: "/repos/o/r/issues",
      body: {
        title: "The daily-sales job needs attention (one-piece-staging)",
        body: expect.stringContaining("more than 30 hours ago"),
      },
    },
    {
      path: "/repos/o/r/issues",
      body: {
        title: "The load-catalog job needs attention (one-piece-staging)",
        body: expect.stringContaining("more than 72 hours ago"),
      },
    },
  ]);
});
