import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores([
    ".claude/**",
    "**/.next/**",
    "**/.open-next/**",
    "**/.wrangler/**",
    "**/next-env.d.ts",
    "**/playwright-report/**",
    "**/test-results/**",
  ]),
  ...nextCoreWebVitals,
  ...nextTypescript,
  { settings: { next: { rootDir: "apps/web" } } },
  prettier,
]);
