import type { CardDeckRule, CardRestriction, DeckRules } from "@poniglif/core";
import { asc, desc } from "drizzle-orm";
import type { Database } from "./index";
import {
  cardDeckRule,
  cardRestriction,
  deckRulesCheck,
  formatRule,
} from "./schema";

type Row<Table extends { $inferSelect: unknown }> = Table["$inferSelect"];

/** A row without a detail that its kind needs. The file has a mistake. */
const broken = (row: { kind: string; cardNumber: string }): never => {
  throw new Error(`The ${row.kind} rule for ${row.cardNumber} isn't complete.`);
};

const toRestriction = (row: Row<typeof cardRestriction>): CardRestriction => {
  const { kind, cardNumber, startsOn, endsOn, source } = row;
  const shared = { cardNumber, startsOn, endsOn, source };
  switch (kind) {
    case "banned":
      return { ...shared, kind };
    case "limited":
      return { ...shared, kind, copies: row.copies ?? broken(row) };
    case "banned-pair":
      return {
        ...shared,
        kind,
        otherCardNumber: row.otherCardNumber ?? broken(row),
      };
  }
};

const toCardRule = (row: Row<typeof cardDeckRule>): CardDeckRule => {
  const { kind, cardNumber, startsOn, endsOn, source } = row;
  const shared = { cardNumber, startsOn, endsOn, source };
  switch (kind) {
    case "any-copies":
    case "every-format":
      return { ...shared, kind };
    case "block":
      return { ...shared, kind, block: row.block ?? broken(row) };
    case "highest-cost":
      return {
        ...shared,
        kind,
        cost: row.cost ?? broken(row),
        cardType: row.cardType,
      };
    case "only-trait":
      return { ...shared, kind, trait: row.trait ?? broken(row) };
  }
};

/**
 * Every official deck rule, for checkDeck. Undefined if they haven't been
 * loaded, and then nobody can say that a deck is legal.
 */
export const findDeckRules = async (
  db: Database,
): Promise<DeckRules | undefined> => {
  const [checks, formats, restrictions, cardRules] = await db.batch([
    db
      .select()
      .from(deckRulesCheck)
      .orderBy(desc(deckRulesCheck.checkedOn))
      .limit(1),
    db.select().from(formatRule).orderBy(asc(formatRule.id)),
    db.select().from(cardRestriction).orderBy(asc(cardRestriction.id)),
    db.select().from(cardDeckRule).orderBy(asc(cardDeckRule.id)),
  ]);
  if (!checks[0]) return undefined;

  return {
    checkedOn: checks[0].checkedOn,
    formats: formats.map(
      ({ format, lowestBlock, startsOn, endsOn, source }) => ({
        format,
        lowestBlock,
        startsOn,
        endsOn,
        source,
      }),
    ),
    restrictions: restrictions.map(toRestriction),
    cardRules: cardRules.map(toCardRule),
  };
};
