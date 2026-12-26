import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

const problemsIn = async (code: string) => {
  const [result] = await eslint.lintText(code, {
    filePath: "apps/web/app/api/v1/example/route.ts",
  });
  return result!.messages
    .map(({ ruleId }) => ruleId)
    .filter((rule) => rule?.startsWith("no-restricted-"));
};

describe("the lint rule for private data", () => {
  it.each([
    `import { purchase } from "@poniglif/db"; export default purchase;`,
    `import { disposal as d } from "@poniglif/db"; export default d;`,
    `import { importBatch } from "@poniglif/db"; export default importBatch;`,
    `import { deck } from "@poniglif/db"; export default deck;`,
    `import { deckCard } from "@poniglif/db"; export default deckCard;`,
    `import * as db from "@poniglif/db"; export default db;`,
    `import { purchase } from "@poniglif/db/src/schema"; export default purchase;`,
    `import { getDb } from "x"; export default getDb().query.purchase;`,
  ])(
    "stops an API route with %s",
    async (code) => {
      expect(await problemsIn(code)).toHaveLength(1);
    },
    30_000,
  );

  it("allows public tables and the collector's own collection", async () => {
    const code = `import { card, collectionOf } from "@poniglif/db"; export default [card, collectionOf];`;

    expect(await problemsIn(code)).toEqual([]);
  });
});
