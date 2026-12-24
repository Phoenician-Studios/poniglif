import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

const scopeOf = (...paths: string[]) =>
  execFileSync("bash", ["scripts/ci-scope.sh"], {
    input: paths.map((path) => `${path}\n`).join(""),
    encoding: "utf8",
  }).trim();

test.each([
  ["none", ["docs/plan.md", ".claude/skills/ui/search.py"]],
  ["static", ["README.md"]],
  ["static", ["docs/plan.md", "packages/core/src/money.test.ts"]],
  ["full", ["apps/web/app/page.tsx"]],
  ["full", ["package-lock.json"]],
  ["full", [".github/workflows/checks.yml"]],
  ["full", ["a-new-folder/file.ts"]],
  ["full", ["docs/plan.md", "README.md", "apps/web/e2e/app.spec.ts"]],
])("runs %s checks for %j", (scope, paths) => {
  expect(scopeOf(...paths)).toBe(scope);
});
