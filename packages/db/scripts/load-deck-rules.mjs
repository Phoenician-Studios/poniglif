// Replaces the official deck rules in a database with the ones in
// deck-rules.json, then names the cards that aren't in the catalog.
// Usage: node load-deck-rules.mjs <where, as Wrangler options>
//   node load-deck-rules.mjs --remote --env staging
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const webApp = fileURLToPath(new URL("../../../apps/web/", import.meta.url));
const where = process.argv.slice(2);
if (!where.includes("--local") && !where.includes("--remote")) {
  throw new Error("Say which database, with --local or --remote.");
}

const { checkedOn, formats, restrictions, cardRules } = JSON.parse(
  readFileSync(new URL("../deck-rules.json", import.meta.url), "utf8"),
);

/** From "OP06-047 Charlotte Pudding". The names are only for people. */
const numberOf = (card) => card.split(" ", 1)[0];

const literal = (value) => {
  if (value === null || value === undefined) return "null";
  return typeof value === "number"
    ? String(value)
    : `'${String(value).replaceAll("'", "''")}'`;
};

const replace = (table, columns, rows) => [
  `delete from ${table}`,
  ...(rows.length > 0
    ? [
        `insert into ${table} (${columns.join(", ")}) values ${rows
          .map((row) => `(${row.map(literal).join(", ")})`)
          .join(", ")}`,
      ]
    : []),
];

const datesOf = ({ startsOn, endsOn, source }) => [startsOn, endsOn, source];
const DATES = ["starts_on", "ends_on", "source"];

// Wrangler runs these as one transaction, so a mistake changes nothing.
const statements = [
  ...replace("deck_rules_check", ["checked_on"], [[checkedOn]]),
  ...replace(
    "format_rule",
    ["format", "lowest_block", ...DATES],
    formats.map((rule) => [rule.format, rule.lowestBlock, ...datesOf(rule)]),
  ),
  ...replace(
    "card_restriction",
    ["kind", "card_number", "other_card_number", "copies", ...DATES],
    restrictions.flatMap((rule) => {
      const numbers = rule.cards.map(numberOf);
      const rows =
        rule.kind === "banned-pair" ? [numbers] : numbers.map((n) => [n, null]);
      return rows.map(([number, other]) => [
        rule.kind,
        number,
        other,
        rule.copies,
        ...datesOf(rule),
      ]);
    }),
  ),
  ...replace(
    "card_deck_rule",
    ["kind", "card_number", "block", "cost", "card_type", "trait", ...DATES],
    cardRules.flatMap((rule) =>
      rule.cards.map((name) => [
        rule.kind,
        numberOf(name),
        rule.block,
        rule.cost,
        rule.cardType,
        rule.trait,
        ...datesOf(rule),
      ]),
    ),
  ),
  `select number from (
    select card_number as number from card_restriction
    union select other_card_number from card_restriction
    union select card_number from card_deck_rule
  ) where number is not null and number not in (select number from card)
  order by number`,
];

const output = execFileSync(
  "npx",
  ["wrangler", "d1", "execute", "DB", ...where]
    .concat("--yes", "--json")
    .concat("--command", statements.join(";\n")),
  { cwd: webApp, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
);

const missing = JSON.parse(output)
  .at(-1)
  .results.map(({ number }) => number);
console.log(`Loaded the official deck rules, last checked on ${checkedOn}.`);
if (missing.length > 0) {
  // GitHub shows a line that starts like this as a warning on the run.
  const start = process.env.GITHUB_ACTIONS ? "::warning::" : "";
  console.log(
    `${start}The deck rules name ${missing.length} cards that aren't in the catalog: ${missing.join(", ")}`,
  );
}
