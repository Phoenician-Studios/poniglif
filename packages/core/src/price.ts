import { addDays, daysBetween } from "./dates";

/** A sale this many days ago still counts. */
export const PRICE_DAYS = 30;

/** How far back the price history goes. */
export const HISTORY_DAYS = 90;

/** How far back sales are listed: the first day of history needs 30 more. */
const LISTED_DAYS = HISTORY_DAYS + PRICE_DAYS;

/**
 * An old sale is judged halfway through the days it counted, so it's compared
 * with the sales on both sides of it.
 */
const JUDGED_AFTER_DAYS = PRICE_DAYS / 2;

/** Not listed, but the oldest listed sales are compared with these. */
const EARLIER_DAYS = PRICE_DAYS - JUDGED_AFTER_DAYS;

/** The sales that `summarizePrice` needs. Older ones change nothing. */
export const SALES_NEEDED = {
  days: LISTED_DAYS + EARLIER_DAYS,
  /** For a printing that hasn't sold for longer: days before its last sale. */
  daysBeforeLast: PRICE_DAYS + EARLIER_DAYS,
};

const FEWEST_SALES = 3; // Fewer than this is too little to depend on.

export type Sale = {
  priceCents: number;
  /** A plain date, such as "2026-12-24". */
  soldOn: string;
};

export type Price<S extends Sale = Sale> = {
  priceCents: number;
  /** Too few sales count, or they're too far apart to agree on a price. */
  isLowData: boolean;
  counted: S[];
  leftOut: S[];
};

/** Twice the median, which is always whole, unlike the median itself. */
const doubleMedian = (cents: number[]): number => {
  const sorted = [...cents].sort((a, b) => a - b);
  const lower = sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
  const upper = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return lower + upper;
};

const averageCents = (sales: Sale[]): number =>
  Math.round(
    sales.reduce((total, { priceCents }) => total + priceCents, 0) /
      sales.length,
  );

/**
 * The average of the sales in the last 30 days, without the ones more than 50%
 * away from the median. Undefined if there were none.
 */
export const priceOn = <S extends Sale>(
  sales: S[],
  today: string,
): Price<S> | undefined => {
  const recent = sales.filter(({ soldOn }) => {
    const age = daysBetween(soldOn, today);
    return age >= 0 && age <= PRICE_DAYS;
  });
  if (recent.length === 0) return undefined;

  const twiceMedian = doubleMedian(recent.map((sale) => sale.priceCents));
  const isUsual = ({ priceCents }: Sale) =>
    2 * Math.abs(2 * priceCents - twiceMedian) <= twiceMedian;
  const usual = recent.filter(isUsual);

  const keepsAll = recent.length < FEWEST_SALES || usual.length === 0;
  const counted = keepsAll ? recent : usual;

  return {
    priceCents: averageCents(counted),
    isLowData: keepsAll || counted.length < FEWEST_SALES,
    counted,
    leftOut: keepsAll ? [] : recent.filter((sale) => !isUsual(sale)),
  };
};

export type PriceSummary<S extends Sale = Sale> = {
  /** Empty if it has never sold. */
  price: {
    priceCents: number;
    isLowData: boolean;
    /** How many sales the price is the average of. */
    saleCount: number;
    /** False if nothing sold in the last 30 days: it's the last known price. */
    isCurrent: boolean;
    /** The day the price is from: today, or the day of the last sale. */
    date: string;
  } | null;
  /**
   * Newest first: the last 120 days, or back to 30 days before the last sale if
   * that's further.
   */
  sales: (S & { isLeftOut: boolean })[];
  /** The price on each day, oldest first. Empty on days without one. */
  history: { date: string; priceCents: number | null }[];
};

/** Everything a card's page says about its price. */
export const summarizePrice = <S extends Sale>(
  allSales: S[],
  today: string,
): PriceSummary<S> => {
  const sales = allSales
    .filter(({ soldOn }) => soldOn <= today)
    .sort((a, b) => b.soldOn.localeCompare(a.soldOn));

  const prices = new Map<string, Price<S> | undefined>();
  const priceFor = (day: string) => {
    if (!prices.has(day)) prices.set(day, priceOn(sales, day));
    return prices.get(day);
  };

  const current = priceFor(today);
  const date = current ? today : sales[0]?.soldOn;
  const known = date === undefined ? undefined : priceFor(date);

  const isListed = ({ soldOn }: Sale) =>
    daysBetween(soldOn, today) <= LISTED_DAYS ||
    (date !== undefined && daysBetween(soldOn, date) <= PRICE_DAYS);

  return {
    price:
      date !== undefined && known
        ? {
            priceCents: known.priceCents,
            isLowData: known.isLowData,
            saleCount: known.counted.length,
            isCurrent: Boolean(current),
            date,
          }
        : null,
    sales: sales.filter(isListed).map((sale) => {
      const isRecent = daysBetween(sale.soldOn, today) <= PRICE_DAYS;
      const judged = priceFor(
        isRecent ? today : addDays(sale.soldOn, JUDGED_AFTER_DAYS),
      );
      return { ...sale, isLeftOut: judged?.leftOut.includes(sale) ?? false };
    }),
    history: Array.from({ length: HISTORY_DAYS + 1 }, (_, index) => {
      const day = addDays(today, index - HISTORY_DAYS);
      return { date: day, priceCents: priceFor(day)?.priceCents ?? null };
    }),
  };
};
