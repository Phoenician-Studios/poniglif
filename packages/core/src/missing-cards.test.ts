import { describe, expect, it } from "vitest";
import { type CardStock, needsOf, summarizeNeeds } from "./missing-cards";

const card = (number: string) => ({ number });

const stock: Record<string, CardStock> = {
  leader: { owned: 0, priceCents: 160 },
  cheap: { owned: 1, priceCents: 50 },
  dear: { owned: 0, priceCents: 450 },
  unpriced: { owned: 1, priceCents: null },
  plenty: { owned: 9, priceCents: 100 },
};

const summaryOf = (
  leader: string | null,
  cards: [string, number][],
  known = stock,
) =>
  summarizeNeeds(
    needsOf(
      {
        leader: leader === null ? null : card(leader),
        cards: cards.map(([number, quantity]) => ({
          card: card(number),
          quantity,
        })),
      },
      (number) => known[number],
    ),
  );

describe("what a deck still needs", () => {
  it("compares every card and the Leader with the collection", () => {
    const summary = summaryOf("leader", [
      ["cheap", 4],
      ["dear", 2],
      ["plenty", 4],
    ]);

    expect(summary).toMatchObject({ needed: 11, owned: 5, missing: 6 });
    expect(summary.costCents).toBe(160 + 3 * 50 + 2 * 450);
    expect(summary.unpriced).toBe(0);
  });

  it("lists the missing cards, the dearest together first", () => {
    const { cards } = summaryOf("leader", [
      ["cheap", 4],
      ["unpriced", 4],
      ["dear", 2],
      ["plenty", 4],
    ]);

    expect(cards).toEqual([
      {
        card: card("dear"),
        needed: 2,
        owned: 0,
        missing: 2,
        priceCents: 450,
        costCents: 900,
      },
      expect.objectContaining({ card: card("leader"), missing: 1 }),
      expect.objectContaining({ card: card("cheap"), costCents: 150 }),
      expect.objectContaining({ card: card("unpriced"), costCents: null }),
    ]);
  });

  it("leaves copies without a price out of the total and counts them", () => {
    const summary = summaryOf(null, [
      ["dear", 1],
      ["unpriced", 4],
    ]);

    expect(summary).toMatchObject({ missing: 4, costCents: 450, unpriced: 3 });
  });

  it("has no total when no missing card has a price", () => {
    expect(summaryOf(null, [["unpriced", 2]])).toMatchObject({
      costCents: null,
      unpriced: 1,
    });
  });

  it("is empty for an empty deck and one that's all owned", () => {
    expect(summaryOf(null, [])).toMatchObject({ needed: 0, cards: [] });
    expect(summaryOf(null, [["plenty", 4]])).toMatchObject({
      needed: 4,
      missing: 0,
      cards: [],
      costCents: null,
    });
  });

  it("says when a card hasn't been looked up", () => {
    expect(summaryOf(null, [["dear", 1]]).isComplete).toBe(true);
    const summary = summaryOf("new", [["dear", 1]]);
    expect(summary).toMatchObject({ isComplete: false, needed: 1 });
  });
});
