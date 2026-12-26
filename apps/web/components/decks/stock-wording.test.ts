import { describe, expect, it } from "vitest";
import { needsText, ownedText, stockText } from "./stock-wording";

it("says how many copies are owned and missing", () => {
  expect(ownedText(0, 4)).toBe("Own 0, missing 4");
  expect(ownedText(1, 4)).toBe("Own 1, missing 3");
  expect(ownedText(6, 4)).toBe("Own all 4");
  expect(ownedText(1, 1)).toBe("You own it");
});

it("says what another copy costs", () => {
  expect(stockText({ owned: 1, priceCents: 320 })).toBe("Own 1, $3.20");
  expect(stockText({ owned: 2, priceCents: null })).toBe("Own 2, no price yet");
  expect(stockText({ owned: 0, priceCents: 45 })).toBe("$0.45");
  expect(stockText({ owned: 0, priceCents: null })).toBe("No price yet");
});

describe("what a deck still needs", () => {
  const textOf = (needs: object, hasLeader = true) => {
    const { before, cost, after } = needsText(
      {
        needed: 51,
        owned: 8,
        missing: 43,
        costCents: 5880,
        unpriced: 0,
        ...needs,
      },
      hasLeader,
    );
    return cost ? `${before} ${cost}${after}` : before;
  };

  it.each([
    [
      {},
      "You own 8 of these 51 cards, Leader included. You’re missing 43. That’s about $58.80.",
    ],
    [
      { unpriced: 3 },
      "You own 8 of these 51 cards, Leader included. You’re missing 43. That’s about $58.80, not counting 3 with no price yet.",
    ],
    [
      { costCents: null, unpriced: 43 },
      "You own 8 of these 51 cards, Leader included. You’re missing 43. They have no price yet.",
    ],
    [
      { owned: 51, missing: 0, costCents: null },
      "You own all 51 cards, Leader included.",
    ],
    [
      { needed: 1, owned: 0, missing: 1 },
      "You don’t own the only card in this deck yet. That’s about $58.80.",
    ],
  ])("with %o", (needs, text) => {
    expect(textOf(needs)).toBe(text);
  });

  it("doesn't mention a Leader that isn't picked", () => {
    expect(textOf({}, false)).toContain("of these 51 cards. You’re");
  });
});
