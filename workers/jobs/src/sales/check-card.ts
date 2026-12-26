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

/** A popular card has a few hundred sales a month, and a page holds 240. */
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

const firstDayFor = ({ checkedOn }: CardToCheck, day: string): string => {
  const oldest = addDays(day, -SALES_NEEDED.days);
  const overlap = checkedOn && addDays(checkedOn, -OVERLAP_DAYS);
  return overlap && overlap > oldest ? overlap : oldest;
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
  const since = firstDayFor(toCheck, day);
  for (let page = 1; page <= MOST_PAGES && takeRequest(); page += 1) {
    const answer = await source.listSales({ card, since, until: day, page });
    found.push(...answer.sales);
    if (!answer.hasMore) break;
  }

  // A sale set aside before may fit now that we know more prices.
  const earlier = await listUnmatchedSales(db, {
    cardNumber: card.number,
    provider,
  });
  const byId = new Map<string, Omit<SourceSale, "id">>([
    ...earlier.map(({ providerId, ...sale }) => [providerId, sale] as const),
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
    provider,
    matched,
    setAside,
    dropped,
  });
  return { added, setAside: setAside.length };
};
