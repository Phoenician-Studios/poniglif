// Deletes the local database, then creates and fills it again.
// Usage: node reset-local.mjs [folder where Wrangler keeps its local state]
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const webApp = fileURLToPath(new URL("../../../apps/web/", import.meta.url));
const sampleData = fileURLToPath(
  new URL("../sample-data.sql", import.meta.url),
);
const loadDeckRules = fileURLToPath(
  new URL("load-deck-rules.mjs", import.meta.url),
);
const stateDir = process.argv[2] ?? join(webApp, ".wrangler", "state");

const d1 = (...args) =>
  execFileSync(
    "npx",
    ["wrangler", "d1", ...args, "--local", "--persist-to", stateDir],
    { cwd: webApp, stdio: "inherit" },
  );

rmSync(join(stateDir, "v3", "d1"), { recursive: true, force: true });
d1("migrations", "apply", "DB", "--force");
// The sample data adds rules of its own, and loading the official ones would
// remove them.
execFileSync(
  process.execPath,
  [loadDeckRules, "--local", "--persist-to", stateDir],
  { stdio: "inherit" },
);
d1("execute", "DB", "--file", sampleData);
