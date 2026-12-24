// Fails unless an outsider is refused by the private test site.
// Usage: node scripts/check-private.mjs <site address> <worker name>
const [site, worker] = process.argv.slice(2);
const {
  CLOUDFLARE_API_TOKEN: token,
  CLOUDFLARE_ACCOUNT_ID: account,
  CLOUDFLARE_API_BASE_URL: api = "https://api.cloudflare.com/client/v4",
  // A new address can take a few minutes to start working.
  CHECK_ATTEMPTS: attempts = "30",
  CHECK_WAIT_MS: waitMs = "10000",
} = process.env;

if (!site || !worker || !token || !account) {
  throw new Error("Needs a site address, a worker name and Cloudflare keys.");
}

const wait = () => new Promise((resolve) => setTimeout(resolve, waitMs));

const visitAsOutsider = async (path) => {
  for (let attempt = 1; attempt <= Number(attempts); attempt += 1) {
    if (attempt > 1) await wait();
    const response = await fetch(new URL(path, site), {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    }).catch(() => undefined);
    if (response && response.status < 500) return response;
  }
  throw new Error(`${path} never answered.`);
};

const isTeamSignIn = (response) => {
  const location = response.headers.get("location");
  return (
    response.status === 302 &&
    URL.canParse(location) &&
    new URL(location).hostname.endsWith(".cloudflareaccess.com")
  );
};

for (const path of ["/", "/api/v1/health"]) {
  if (!isTeamSignIn(await visitAsOutsider(path))) {
    throw new Error(`${path} didn't send an outsider to the team sign-in.`);
  }
}

// These automatic addresses would skip the team sign-in.
const response = await fetch(
  `${api}/accounts/${account}/workers/scripts/${worker}/subdomain`,
  { headers: { authorization: `Bearer ${token}` } },
);
const { result } = await response.json();
if (result?.enabled !== false || result?.previews_enabled !== false) {
  throw new Error("The workers.dev or preview address isn't turned off.");
}

console.log("The site is private.");
