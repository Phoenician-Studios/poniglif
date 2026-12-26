import { afterAll, beforeAll, describe, expect, it } from "vitest";
import file from "../deck-rules.json";
import { type Database, cardRestriction, deckRulesCheck } from "./index";
import { findDeckRules } from "./deck-rules";
import { openEmptyDatabase } from "./testing/empty-database";

describe("the file of official deck rules", () => {
  const cardGroups = [...file.restrictions, ...file.cardRules];
  const entries = [...file.formats, ...cardGroups];

  it("has a link to the official site on every entry", () => {
    for (const { source } of entries) {
      expect(source).toMatch(/^https:\/\/en\.onepiece-cardgame\.com\//);
    }
  });

  it("never ends a rule before it starts", () => {
    for (const { startsOn, endsOn } of entries) {
      expect(endsOn === null || startsOn <= endsOn, startsOn).toBe(true);
    }
  });

  it("starts every card with its number", () => {
    for (const card of cardGroups.flatMap(({ cards }) => cards)) {
      expect(card).toMatch(/^(OP\d\d|EB\d\d|ST\d\d|PRB\d\d|P)-\d{3} \S/);
    }
  });

  it("names two cards in every banned pair", () => {
    const pairs = file.restrictions.filter(
      ({ kind }) => kind === "banned-pair",
    );

    expect(pairs.map(({ cards }) => cards.length)).toEqual(pairs.map(() => 2));
  });

  it("has no card twice under the same kind of rule", () => {
    const cards = cardGroups
      .filter(({ kind }) => kind !== "banned-pair")
      .flatMap(({ kind, cards }) => cards.map((card) => `${kind} ${card}`));

    expect(new Set(cards).size).toBe(cards.length);
  });
});

describe("findDeckRules", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeAll(async () => {
    ({ db, close } = await openEmptyDatabase());
  }, 60_000);

  afterAll(() => close?.());

  it("finds nothing before the rules are loaded", async () => {
    expect(await findDeckRules(db)).toBeUndefined();
  });

  it("refuses a rule that's missing a detail", async () => {
    await db.insert(deckRulesCheck).values({ checkedOn: "2026-12-26" });
    await db.insert(cardRestriction).values({
      kind: "limited",
      cardNumber: "TS01-002",
      startsOn: "2026-12-26",
      source: "https://example.com",
    });

    await expect(findDeckRules(db)).rejects.toThrow(
      "The limited rule for TS01-002 isn't complete.",
    );
  });
});
