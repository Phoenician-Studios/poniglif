import { SALES_NEEDED, addDays, matchSale } from "@poniglif/core";
import {
  type CardToCheck,
  type CheckedCard,
  type Database,
  findCardToMatch,
  listUnmatchedSales,
  saveCheckedCard,
} from "@poniglif/db";
import type { SalesSource, SourceSale } from "@poniglif/providers";

/**
 * For one card in one check. A page holds 240 sales, and the next check goes on
 * with what's left.
 */
const MOST_PAGES = 5;

/** Asked for again each time, because some sales are reported late. */
const OVERLAP_DAYS = 3;

type CardCheck = {
  card: CardToCheck;
  day: string;
  source: SalesSource;
  /** The provider whose printings the sales are matched to. */
  printingsFrom: string;
  /** Called before each request. Gives false when there are none left today. */
  takeRequest: () => boolean;
};

type Days = { from: string; to: string };

const later = (one: string, other: string) => (one > other ? one : other);
const earlier = (one: string, other: string) => (one < other ? one : other);

/** The new days first, and then the ones an earlier check couldn't finish. */
const daysToRead = (
  { checkedOn, missingFrom, missingTo }: CardToCheck,
  day: string,
): Days[] => {
  const oldest = addDays(day, -SALES_NEEDED.days);
  const from = checkedOn
    ? later(oldest, addDays(checkedOn, -OVERLAP_DAYS))
    : oldest;
  return [
    { from, to: day },
    ...(missingFrom && missingTo && missingTo >= oldest
      ? [{ from: later(oldest, missingFrom), to: missingTo }]
      : []),
  ];
};

/**
 * Gathers a card's new sales, matches them and saves them. If anything goes
 * wrong, nothing is saved, so the card keeps its price and that price's date.
 */
export const checkCard = async (
  db: Database,
  { card: toCheck, day, source, printingsFrom, takeRequest }: CardCheck,
): Promise<{ added: number; setAside: number }> => {
  const card = await findCardToMatch(db, {
    cardNumber: toCheck.number,
    provider: printingsFrom,
  });
  if (!card) return { added: 0, setAside: 0 };

  const { provider } = source;
  const found: SourceSale[] = [];
  let pagesLeft = MOST_PAGES;

  /** Gives the days it couldn't finish. Sales come newest first. */
  const read = async ({ from, to }: Days): Promise<Days | null> => {
    let unread = to;
    for (let page = 1; pagesLeft > 0 && takeRequest(); page += 1) {
      pagesLeft -= 1;
      const { sales, hasMore } = await source.listSales({
        card,
        since: from,
        until: to,
        page,
      });
      found.push(...sales);
      if (!hasMore) return null;
      unread = sales.map(({ soldOn }) => soldOn).reduce(earlier, unread);
    }
    return { from, to: unread };
  };

  let missing: Days | null = null;
  for (const days of daysToRead(toCheck, day)) {
    const unread = await read(days);
    // One stretch of days is enough, because reading a day twice is harmless.
    missing =
      missing && unread
        ? {
            from: earlier(missing.from, unread.from),
            to: later(missing.to, unread.to),
          }
        : (missing ?? unread);
  }

  // A sale set aside before may fit now that we know more prices.
  const waiting = await listUnmatchedSales(db, {
    cardNumber: card.number,
    provider,
  });
  const byId = new Map<string, Omit<SourceSale, "id">>([
    ...waiting.map(({ providerId, ...sale }) => [providerId, sale] as const),
    ...found.map(({ id, ...sale }) => [id, sale] as const),
  ]);

  const matched: CheckedCard["matched"] = [];
  const setAside: CheckedCard["setAside"] = [];
  const dropped: string[] = [];
  for (const [providerId, sale] of byId) {
    const { title, priceCents, shippingCents, soldOn } = sale;
    const row = {
      title,
      priceCents,
      shippingCents,
      soldOn,
      provider,
      providerId,
    };
    const match = matchSale(sale, card);
    if (match.outcome === "matched") {
      matched.push({ ...row, printingId: match.printingId });
    } else if (match.outcome === "set-aside") {
      setAside.push({ ...row, reason: match.reason });
    } else {
      dropped.push(providerId);
    }
  }

  const { added } = await saveCheckedCard(db, {
    cardNumber: card.number,
    checkedOn: day,
    missing,
    provider,
    matched,
    setAside,
    dropped,
  });
  return { added, setAside: setAside.length };
};
