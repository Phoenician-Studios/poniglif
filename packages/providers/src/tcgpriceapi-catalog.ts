import { z } from "zod";
import type {
  CatalogSource,
  SourcePrinting,
  SourceSet,
} from "./catalog-source";
import type { AskProvider } from "./provider-request";

const GAME = "One Piece Card Game";
const PAGE_SIZE = 100;

const gameSets = z.array(z.object({ game: z.string(), set: z.string() }));

const cards = z.array(
  z.object({
    card_id: z.string().min(1),
    name: z.string().min(1),
    number: z.string().nullable(),
    rarity: z.string().nullable(),
    image_url: z.string().nullable(),
  }),
);
type Card = z.output<typeof cards>[number];

/** Card numbers look like OP05-119, ST01-012, EB01-001 and P-001. */
const CARD_NUMBER = /^[A-Z]{1,4}\d{0,2}-\d{3}$/;

/** "OP05: Awakening of the New Era" or "ST-01: Starter Deck 1". */
const CODED_SET = /^([A-Z]+)-?(\d+)\s*:\s*(.+)$/;

/** The short forms printed on the cards. */
const RARITIES: Record<string, string> = {
  Leader: "L",
  Common: "C",
  Uncommon: "UC",
  Rare: "R",
  "Super Rare": "SR",
  "Secret Rare": "SEC",
  "Treasure Rare": "TR",
  Promo: "P",
};

/** Sets without a code of their own get one from their name. */
const codeFromName = (name: string) =>
  name
    .replace(/^One Piece /, "")
    .replace(/ Cards?$/, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20) || "OTHER";

export const readSet = (listed: string): SourceSet => {
  const [, letters, number, name] = CODED_SET.exec(listed) ?? [];
  return letters && number && name
    ? { id: listed, code: `${letters}${number.padStart(2, "0")}`, name }
    : { id: listed, code: codeFromName(listed), name: listed };
};

/**
 * Real names that are part of a card's name, such as "Mr.1(Daz.Bonez)". The
 * provider sometimes writes a space before them, which makes them look like notes.
 */
const REAL_NAME =
  /\s+(?=\((?:Daz\.Bonez|Bentham|Galdino|Zala|Babe|Gem|Mikita|Drophy|Marianne)\))/;

/** "(Parallel)" or "[Winner]" after a space. */
const NOTE = /\s+(?:\(([^()]*)\)|\[([^[\]]*)\])/g;

/**
 * Splits "Nami (OP01-016) (Alternate Art) (Manga)" into the card's name and what
 * sets this printing apart. Notes that only repeat the number are left out.
 */
export const readName = (
  listed: string,
  cardNumber: string,
): Pick<SourcePrinting, "name" | "variant"> => {
  const shortNumber = cardNumber.split("-")[1];
  const text = listed.replace(REAL_NAME, "");
  const notes = [...text.matchAll(NOTE)]
    .map(([, round, square]) => (round ?? square ?? "").trim())
    .filter((note) => note && note !== cardNumber && note !== shortNumber);
  const name = text
    .replace(NOTE, "")
    .replace(new RegExp(`\\s+-\\s+${cardNumber}$`), "")
    .trim();
  return { name: name || listed, variant: notes.join(", ") || "Regular" };
};

const readPrinting = (card: Card): SourcePrinting[] => {
  const cardNumber = card.number?.trim().toUpperCase() ?? "";
  // Booster boxes and other products aren't cards, and have no card number.
  if (!CARD_NUMBER.test(cardNumber)) return [];

  const rarity = card.rarity ?? "Unknown";
  return [
    {
      id: card.card_id,
      cardNumber,
      ...readName(card.name, cardNumber),
      rarity: RARITIES[rarity] ?? rarity,
      // This game only has the English cards.
      language: "en",
      imageUrl: card.image_url,
    },
  ];
};

/** Cards from https://tcgpriceapi.com, which lists them as TCGplayer does. */
export const createTcgPriceApiCatalog = (ask: AskProvider): CatalogSource => ({
  provider: "tcgpriceapi",
  pageSize: PAGE_SIZE,

  listSets: async () => {
    const sets = await ask("/v1/sets", { game: GAME }, gameSets);
    return sets.map(({ set }) => readSet(set));
  },

  listPrintings: async (set, page) => {
    const offset = page === null ? 0 : Number(page);
    const found = await ask(
      "/v1/cards",
      { game: GAME, set: set.id, limit: PAGE_SIZE, offset },
      cards,
    );
    const printings = found.flatMap(readPrinting);
    return {
      printings,
      skipped: found.length - printings.length,
      nextPage: found.length < PAGE_SIZE ? null : String(offset + PAGE_SIZE),
    };
  },
});
