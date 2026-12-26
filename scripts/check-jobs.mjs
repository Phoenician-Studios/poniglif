// Tells the team when a scheduled job failed or didn't run, by opening a GitHub
// issue. It closes the issue once the job works again. It runs on GitHub, so it
// also notices when nothing ran on Cloudflare at all.
// Usage: node scripts/check-jobs.mjs <database name>
const [database] = process.argv.slice(2);
const {
  CLOUDFLARE_API_TOKEN: cloudflareToken,
  CLOUDFLARE_ACCOUNT_ID: account,
  CLOUDFLARE_API_BASE_URL: cloudflare = "https://api.cloudflare.com/client/v4",
  GITHUB_TOKEN: githubToken,
  GITHUB_REPOSITORY: repository,
  GITHUB_API_URL: github = "https://api.github.com",
  ISSUE_ASSIGNEE: assignee,
  DEPLOY_JOBS: deployJobs,
} = process.env;

/** Every job to watch, and the most hours that may pass between good runs. */
const JOBS = [
  { job: "backup", maxHours: 24, help: "docs/restore-the-database.md" },
  // These are in the jobs worker, which isn't deployed until this is on.
  ...(deployJobs === "true"
    ? [
        { job: "daily-sales", maxHours: 30, help: "README.md" },
        // It can wait days for a provider's limit.
        { job: "load-catalog", maxHours: 72, help: "README.md" },
      ]
    : []),
];

if (!database || !cloudflareToken || !account || !githubToken || !repository) {
  throw new Error("Needs a database name, and Cloudflare and GitHub keys.");
}

const request = async (url, token, method = "GET", body) => {
  const response = await fetch(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  // The address only: an answer could hold details that don't belong in a log.
  if (!response.ok) throw new Error(`${method} ${url}: ${response.status}`);
  return response.json();
};

const databases = `${cloudflare}/accounts/${account}/d1/database`;
const found = await request(`${databases}?name=${database}`, cloudflareToken);
const databaseId = found.result.find(({ name }) => name === database)?.uuid;
if (!databaseId) throw new Error(`${database} doesn't exist.`);

const latestRun = async (job, statuses) => {
  const marks = statuses.map(() => "?").join(", ");
  const answer = await request(
    `${databases}/${databaseId}/query`,
    cloudflareToken,
    "POST",
    {
      sql: `select status, started_at, error_type from job_run where job = ? and status in (${marks}) order by started_at desc limit 1`,
      params: [job, ...statuses],
    },
  );
  return answer.result[0].results[0];
};

const describeTime = (ms) =>
  `${new Date(ms).toISOString().slice(0, 16).replace("T", " ")} UTC`;

/** What's wrong with a job, or undefined. This repository is public. */
const findProblem = async ({ job, maxHours }) => {
  const last = await latestRun(job, ["succeeded", "failed"]);
  if (last?.status === "failed") {
    return `The run of ${describeTime(last.started_at)} failed with ${last.error_type ?? "an unknown error"}.`;
  }
  const good = await latestRun(job, ["succeeded"]);
  if (!good) return "It has never finished.";
  return Date.now() - good.started_at > maxHours * 3_600_000
    ? `It last worked at ${describeTime(good.started_at)}, more than ${maxHours} hours ago.`
    : undefined;
};

const issues = `${github}/repos/${repository}/issues`;
// Anyone can open an issue here, so only ours count.
const openIssues = await request(
  `${issues}?state=open&creator=github-actions%5Bbot%5D&per_page=100`,
  githubToken,
);

for (const watched of JOBS) {
  const title = `The ${watched.job} job needs attention (${database})`;
  const problem = await findProblem(watched);
  const issue = openIssues.find((open) => open.title === title);

  if (problem && !issue) {
    await request(issues, githubToken, "POST", {
      title,
      body: `${problem}\n\nWhat to do: ${watched.help}. The details are in the worker's logs on Cloudflare. This closes by itself once the job works again.`,
      assignees: assignee ? [assignee] : [],
    });
  } else if (problem) {
    await request(`${issues}/${issue.number}/comments`, githubToken, "POST", {
      body: `Still not working. ${problem}`,
    });
  } else if (issue) {
    await request(`${issues}/${issue.number}/comments`, githubToken, "POST", {
      body: "It works again.",
    });
    await request(`${issues}/${issue.number}`, githubToken, "PATCH", {
      state: "closed",
    });
  }
  console.log(`${watched.job}: ${problem ?? "fine"}`);
}
