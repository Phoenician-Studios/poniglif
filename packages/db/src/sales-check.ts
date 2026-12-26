import type {
  MatchableCard,
  SaleToMatch,
  SetAsideReason,
} from "@poniglif/core";
import { and, asc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { inList } from "./in-list";
import type { Database } from "./index";
import {
  card,
  cardSet,
  marketSale,
  printing,
  purchase,
  referencePrice,
  salesCheck,
  unmatchedSale,
} from "./schema";

/** Older sales don't change any price we show, so they stop being useful. */
const UNMATCHED_DAYS = 120;

/** D1 takes at most 100 values in a statement. */
const ROWS_PER_INSERT = 10;

const inChunks = <Item>(items: Item[], size: number): Item[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );

/** A sale as a provider gave it, before we know which printing it was of. */
export type FoundSale = Pick<SaleToMatch, "title" | "priceCents"> & {
  shippingCents: number | null;
  /** A plain date in UTC, such as "2026-12-24". */
  soldOn: string;
  provider: string;
  providerId: string;
};

/** A card whose sales weren't gathered today yet. */
export type CardToCheck = {
  number: string;
  /** The last day they were. Null if never. */
  checkedOn: string | null;
  missingFrom: string | null;
  missingTo: string | null;
};

const isEnglish = eq(printing.language, "en");

/** Says that someone owns the card, without saying who. */
const isOwned = sql`exists (
  select 1 from ${purchase} as owned
  join ${printing} as version on version.id = owned.printing_id
  where version.card_number = ${card.number} and owned.remaining_quantity > 0
)`;

type CardsToCheck = {
  /** Only cards with an English printing from this provider. */
  provider: string;
  today: string;
  /** Cards nobody owns wait until their last check was before this day. */
  othersBefore: string;
  limit: number;
};

/** The cards to check next: ones people own first, then the longest waiting. */
export const listCardsToCheck = (
  db: Database,
  { provider, today, othersBefore, limit }: CardsToCheck,
): Promise<CardToCheck[]> =>
  db
    .select({
      number: card.number,
      checkedOn: salesCheck.checkedOn,
      missingFrom: salesCheck.missingFrom,
      missingTo: salesCheck.missingTo,
    })
    .from(card)
    .leftJoin(salesCheck, eq(salesCheck.cardNumber, card.number))
    .where(
      and(
        inArray(
          card.number,
          db
            .select({ number: printing.cardNumber })
            .from(printing)
            .where(and(isEnglish, eq(printing.provider, provider))),
        ),
        or(
          isNull(salesCheck.checkedOn),
          lt(salesCheck.checkedOn, othersBefore),
          and(lt(salesCheck.checkedOn, today), isOwned),
        ),
      ),
    )
    .orderBy(
      sql`${isOwned} desc`,
      sql`${salesCheck.checkedOn} is not null`,
      asc(salesCheck.checkedOn),
      asc(card.number),
    )
    .limit(limit);

/** Printings of these cards without a reference price newer than a day. */
export const listPrintingsToPrice = (
  db: Database,
  {
    cardNumbers,
    provider,
    olderThan,
  }: { cardNumbers: string[]; provider: string; olderThan: string },
): Promise<{ id: string; providerId: string; cardNumber: string }[]> =>
  db
    .select({
      id: printing.id,
      providerId: printing.providerId,
      cardNumber: printing.cardNumber,
    })
    .from(printing)
    .leftJoin(referencePrice, eq(referencePrice.printingId, printing.id))
    .where(
      and(
        isEnglish,
        eq(printing.provider, provider),
        inArray(printing.cardNumber, inList(cardNumbers)),
        or(
          isNull(referencePrice.checkedOn),
          lt(referencePrice.checkedOn, olderThan),
        ),
      ),
    )
    .orderBy(asc(printing.cardNumber), asc(printing.id));

export const saveReferencePrices = async (
  db: Database,
  prices: { printingId: string; priceCents: number | null }[],
  checkedOn: string,
): Promise<void> => {
  const [first, ...rest] = inChunks(prices, ROWS_PER_INSERT).map((rows) =>
    db
      .insert(referencePrice)
      .values(rows.map((row) => ({ ...row, checkedOn })))
      .onConflictDoUpdate({
        target: referencePrice.printingId,
        set: {
          priceCents: sql`excluded.price_cents`,
          checkedOn: sql`excluded.checked_on`,
        },
      }),
  );
  if (first) await db.batch([first, ...rest]);
};

/** A card with everything needed to match its sales to one of its printings. */
export const findCardToMatch = async (
  db: Database,
  { cardNumber, provider }: { cardNumber: string; provider: string },
): Promise<MatchableCard | undefined> => {
  const rows = await db
    .select({
      name: card.name,
      id: printing.id,
      variant: printing.variant,
      setCode: printing.setCode,
      setName: sql<string>`${cardSet.name}`.as("set_name"),
      referenceCents: referencePrice.priceCents,
    })
    .from(printing)
    .innerJoin(card, eq(card.number, printing.cardNumber))
    .innerJoin(cardSet, eq(cardSet.code, printing.setCode))
    .leftJoin(referencePrice, eq(referencePrice.printingId, printing.id))
    .where(
      and(
        eq(printing.cardNumber, cardNumber),
        eq(printing.provider, provider),
        isEnglish,
      ),
    )
    .orderBy(asc(printing.id));
  const [first] = rows;
  return (
    first && {
      number: cardNumber,
      name: first.name,
      printings: rows.map(
        ({ id, variant, setCode, setName, referenceCents }) => ({
          id,
          variant,
          setCode,
          setName,
          referenceCents,
        }),
      ),
    }
  );
};

/** Sales set aside earlier, to try again with what we know now. */
export const listUnmatchedSales = (
  db: Database,
  { cardNumber, provider }: { cardNumber: string; provider: string },
): Promise<FoundSale[]> =>
  db
    .select({
      title: unmatchedSale.title,
      priceCents: unmatchedSale.priceCents,
      shippingCents: unmatchedSale.shippingCents,
      soldOn: unmatchedSale.soldOn,
      provider: unmatchedSale.provider,
      providerId: unmatchedSale.providerId,
    })
    .from(unmatchedSale)
    .where(
      and(
        eq(unmatchedSale.cardNumber, cardNumber),
        eq(unmatchedSale.provider, provider),
      ),
    );

export type CheckedCard = {
  cardNumber: string;
  checkedOn: string;
  /** The days with sales that are still to be read, if any. */
  missing: { from: string; to: string } | null;
  provider: string;
  matched: (FoundSale & { printingId: string })[];
  setAside: (FoundSale & { reason: SetAsideReason })[];
  /** Earlier set aside, and now known not to be a sale we track. */
  dropped: string[];
};

/**
 * Saves everything one check found, or nothing. Saving the same sales again
 * changes nothing, and a sale that was matched before keeps its printing.
 */
export const saveCheckedCard = async (
  db: Database,
  {
    cardNumber,
    checkedOn,
    missing,
    provider,
    matched,
    setAside,
    dropped,
  }: CheckedCard,
): Promise<{ added: number }> => {
  const settled = [...matched.map(({ providerId }) => providerId), ...dropped];
  // Written out, because Drizzle leaves the table off a name in a delete.
  const isCounted = sql`exists (
    select 1 from market_sale as counted
    where counted.provider = unmatched_sale.provider
      and counted.provider_id = unmatched_sale.provider_id
  )`;

  const inserts = inChunks(matched, ROWS_PER_INSERT).map((rows) =>
    db.insert(marketSale).values(rows).onConflictDoNothing(),
  );
  const results = await db.batch([
    db
      .insert(salesCheck)
      .values({
        cardNumber,
        checkedOn,
        missingFrom: missing?.from ?? null,
        missingTo: missing?.to ?? null,
      })
      .onConflictDoUpdate({
        target: salesCheck.cardNumber,
        // A late retry of an older day doesn't turn the date back.
        set: {
          checkedOn: sql`max(sales_check.checked_on, excluded.checked_on)`,
          missingFrom: sql`excluded.missing_from`,
          missingTo: sql`excluded.missing_to`,
        },
      }),
    ...inserts,
    ...inChunks(setAside, ROWS_PER_INSERT).map((rows) =>
      db
        .insert(unmatchedSale)
        .values(rows.map((row) => ({ ...row, cardNumber })))
        .onConflictDoUpdate({
          target: [unmatchedSale.provider, unmatchedSale.providerId],
          set: { reason: sql`excluded.reason` },
        }),
    ),
    db
      .delete(unmatchedSale)
      .where(
        and(
          eq(unmatchedSale.provider, provider),
          eq(unmatchedSale.cardNumber, cardNumber),
          or(
            inArray(unmatchedSale.providerId, inList(settled)),
            isCounted,
            lt(
              unmatchedSale.soldOn,
              sql`date(${checkedOn}, ${`-${UNMATCHED_DAYS} days`})`,
            ),
          ),
        ),
      ),
  ]);
  const added = results
    .slice(1, 1 + inserts.length)
    .reduce((sum, result) => sum + changesOf(result), 0);
  return { added };
};

const changesOf = (result: unknown): number =>
  (result as { meta?: { changes?: number } }).meta?.changes ?? 0;
