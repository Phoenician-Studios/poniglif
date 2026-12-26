import type { DeckCard } from "@poniglif/core";
import { sql } from "drizzle-orm";
import type { Database } from "./index";

/** What a source of deck details knows about a card. Its name isn't used. */
export type CardDetails = Omit<DeckCard, "name">;

/** Keeps each statement well under D1's limit on the size of a value. */
const CARDS_PER_STATEMENT = 200;

const cleanText = (text: string | null) => text?.trim() || null;

const cleanList = (values: string[]) => [
  ...new Set(values.map((value) => value.trim()).filter(Boolean)),
];

/** Sources often write 0 or an empty text for a detail a card doesn't have. */
const withoutMissing = (details: CardDetails): CardDetails => {
  const { type } = details;
  const canFight = type === "leader" || type === "character";
  const canBePlayed = type !== "leader" && type !== "don";

  return {
    number: details.number,
    type,
    colors: cleanList(details.colors),
    cost: canBePlayed ? details.cost : null,
    power: canFight ? details.power : null,
    counter: type === "character" ? details.counter || null : null,
    attribute: canFight ? cleanText(details.attribute) : null,
    traits: cleanList(details.traits),
    effect: cleanText(details.effect),
    blockNumber: details.blockNumber || null,
  };
};

/**
 * Saves the details that decks need, from whichever source has them. Only cards
 * that are already in the catalog change. Gives the number of cards that did,
 * so loading the same details again gives 0.
 */
export const saveCardDetails = async (
  db: Database,
  details: CardDetails[],
): Promise<number> => {
  let changed = 0;
  for (let start = 0; start < details.length; start += CARDS_PER_STATEMENT) {
    const rows = details
      .slice(start, start + CARDS_PER_STATEMENT)
      .map(withoutMissing);
    const { meta } = await db.run(sql`
      with loaded as (
        select
          value ->> 'number' as number,
          value ->> 'type' as type,
          value -> 'colors' as colors,
          value ->> 'cost' as cost,
          value ->> 'power' as power,
          value ->> 'counter' as counter,
          value ->> 'attribute' as attribute,
          value -> 'traits' as traits,
          value ->> 'effect' as effect,
          value ->> 'blockNumber' as block_number
        from json_each(${JSON.stringify(rows)})
      )
      update card set
        type = loaded.type,
        colors = loaded.colors,
        cost = loaded.cost,
        power = loaded.power,
        counter = loaded.counter,
        attribute = loaded.attribute,
        traits = loaded.traits,
        effect = loaded.effect,
        block_number = loaded.block_number
      from loaded
      where card.number = loaded.number and (
        card.type, card.colors, card.cost, card.power, card.counter,
        card.attribute, card.traits, card.effect, card.block_number
      ) is not (
        loaded.type, loaded.colors, loaded.cost, loaded.power, loaded.counter,
        loaded.attribute, loaded.traits, loaded.effect, loaded.block_number
      )
    `);
    changed += meta.changes;
  }
  return changed;
};
