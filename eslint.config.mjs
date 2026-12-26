import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";

const PRIVATE_TABLES = [
  "purchase",
  "importBatch",
  "disposal",
  "disposalAllocation",
  "deck",
  "deckCard",
];
const USE_THE_COLLECTION =
  "This table is private to each collector. Use collectionOf, which only reaches the signed-in collector's rows.";

const openNext = {
  name: "@opennextjs/cloudflare",
  message: "Use getPlatform in server/platform.ts, so the adapter can change.",
};

/** Keeps every page, API route and job away from other collectors' data. */
const privateData = {
  files: ["{apps,workers}/**/*.{ts,tsx,js,jsx,mjs,mts}"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        paths: [
          {
            name: "@poniglif/db",
            importNames: PRIVATE_TABLES,
            message: USE_THE_COLLECTION,
          },
          openNext,
        ],
        patterns: [
          {
            regex: "^@poniglif/db/(?!testing$)|packages/db/",
            message: "Import from @poniglif/db.",
          },
        ],
      },
    ],
    "no-restricted-syntax": [
      "error",
      {
        // db.query.purchase reaches a table without importing it.
        selector: `MemberExpression[object.property.name="query"][property.name=/^(${PRIVATE_TABLES.join("|")})$/]`,
        message: USE_THE_COLLECTION,
      },
    ],
  },
};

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
  privateData,
  {
    // The adapter's own files.
    files: [
      "apps/web/next.config.ts",
      "apps/web/open-next.config.ts",
      "apps/web/server/platform.ts",
    ],
    rules: { "no-restricted-imports": "off" },
  },
  prettier,
]);
