// Runs several npm scripts at once and prints each one's output when it ends.
// Usage: node scripts/run-parallel.mjs typecheck lint
import { spawn } from "node:child_process";

const runScript = (name) =>
  new Promise((resolve) => {
    const startedAt = Date.now();
    const chunks = [];
    const child = spawn(`npm run --silent ${name}`, { shell: true });
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.stderr.on("data", (chunk) => chunks.push(chunk));
    child.on("close", (code) => {
      const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
      const result = code === 0 ? "passed" : "FAILED";
      console.log(`\n${name} ${result} (${seconds}s)`);
      process.stdout.write(Buffer.concat(chunks));
      resolve(code === 0);
    });
  });

const results = await Promise.all(process.argv.slice(2).map(runScript));
process.exitCode = results.every(Boolean) ? 0 : 1;
