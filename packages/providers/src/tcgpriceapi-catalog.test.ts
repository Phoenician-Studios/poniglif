import { describe, expect, it, vi } from "vitest";
import { createAskProvider } from "./provider-request";
import {
  createTcgPriceApiCatalog,
  readName,
  readSet,
} from "./tcgpriceapi-catalog";

describe("reading a set", () => {
  it.each([
    ["OP05: Awakening of the New Era", "OP05", "Awakening of the New Era"],
    ["ST-01: Starter Deck 1", "ST01", "Starter Deck 1"],
    ["One Piece Promotion Cards", "PROMOTION", "One Piece Promotion Cards"],
    ["One Piece Demo Deck Cards", "DEMO-DECK", "One Piece Demo Deck Cards"],
  ])("finds the code and name of %s", (listed, code, name) => {
    expect(readSet(listed)).toEqual({ id: listed, code, name });
  });
});

describe("reading a card's name", () => {
  // The spellings are the provider's. The cards are only examples of each.
  it.each([
    ["Tobin Reed", "Tobin Reed", "Regular"],
    ["Tobin Reed (002)", "Tobin Reed", "Regular"],
    ["Tobin Reed (Parallel)", "Tobin Reed", "Parallel"],
    ["Tobin Reed (002) (SP) (Gold)", "Tobin Reed", "SP, Gold"],
    ["Tobin Reed (TS01-002) (Manga)", "Tobin Reed", "Manga"],
    ["Tobin Reed - TS01-002 (Reprint)", "Tobin Reed", "Reprint"],
    ["Tobin Reed - TS01-002", "Tobin Reed", "Regular"],
    [
      "Tobin Reed (002) (Regional 2024 Vol. 2) [Winner]",
      "Tobin Reed",
      "Regional 2024 Vol. 2, Winner",
    ],
    ["Tobin Reed (Parallel) (002)", "Tobin Reed", "Parallel"],
    ["Mr.9(Old Tobin) (Parallel)", "Mr.9(Old Tobin)", "Parallel"],
    ["Mr.1 (Daz.Bonez) (Parallel)", "Mr.1(Daz.Bonez)", "Parallel"],
    ["Raise the Lanterns!!", "Raise the Lanterns!!", "Regular"],
  ])("splits %s", (listed, name, variant) => {
    expect(readName(listed, "TS01-002")).toEqual({ name, variant });
  });
});

const cardOf = (changes: object = {}) => ({
  card_id: "card_1",
  name: "Tobin Reed (Parallel)",
  set: "TS01: Lantern Sea",
  number: "TS01-002",
  rarity: "Super Rare",
  image_url: "https://pictures.test/1.jpg",
  ...changes,
});

const catalogOf = (answer: unknown) => {
  const send = vi.fn<typeof fetch>(async () => Response.json(answer));
  const ask = createAskProvider({
    provider: "tcgpriceapi",
    baseUrl: "https://provider.test",
    apiKey: "only-for-this-test",
    fetch: send,
  });
  return { send, catalog: createTcgPriceApiCatalog(ask) };
};

describe("TCGPriceAPI's catalog", () => {
  it("lists a set's printings", async () => {
    const { catalog, send } = catalogOf([cardOf()]);

    expect(
      await catalog.listPrintings({ id: "TS01: Lantern Sea" }, null),
    ).toEqual({
      printings: [
        {
          id: "card_1",
          cardNumber: "TS01-002",
          name: "Tobin Reed",
          variant: "Parallel",
          rarity: "SR",
          language: "en",
          imageUrl: "https://pictures.test/1.jpg",
        },
      ],
      skipped: 0,
      nextPage: null,
    });
    expect(
      Object.fromEntries(new URL(String(send.mock.calls[0]![0])).searchParams),
    ).toEqual({
      game: "One Piece Card Game",
      set: "TS01: Lantern Sea",
      limit: "100",
      offset: "0",
    });
  });

  it("goes on to the next page after a full one", async () => {
    const { catalog, send } = catalogOf(
      Array.from({ length: 100 }, () => cardOf()),
    );

    const { nextPage } = await catalog.listPrintings({ id: "TS01" }, "100");

    expect(nextPage).toBe("200");
    expect(String(send.mock.calls[0]![0])).toContain("offset=100");
  });

  it("leaves out and counts what isn't a card", async () => {
    const { catalog } = catalogOf([
      cardOf(),
      cardOf({ name: "Lantern Sea Booster Box", number: null, rarity: null }),
      cardOf({ number: "" }),
    ]);

    const page = await catalog.listPrintings({ id: "TS01" }, null);

    expect(page.printings).toHaveLength(1);
    expect(page.skipped).toBe(2);
  });

  it("keeps a rarity it doesn't know, and says when there's none", async () => {
    const { catalog } = catalogOf([
      cardOf({ rarity: "Golden Rare" }),
      cardOf({ rarity: null }),
    ]);

    const { printings } = await catalog.listPrintings({ id: "TS01" }, null);

    expect(printings.map(({ rarity }) => rarity)).toEqual([
      "Golden Rare",
      "Unknown",
    ]);
  });
});
