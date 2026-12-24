import type { Holding } from "./holding";

export const COLLECTION_SORTS = ["value", "gain", "newest", "name"] as const;

export type CollectionSort = (typeof COLLECTION_SORTS)[number];

export type HoldingWorth = {
  /** What the copies are worth together. Null without a Current Price. */
  valueCents: number | null;
  /** Value minus Cost. Null if either of them isn't known. */
  gainCents: number | null;
};

export const worthOf = (
  { copies, costCents }: Holding,
  priceCents: number | null,
): HoldingWorth => {
  const valueCents = priceCents === null ? null : priceCents * copies;
  return {
    valueCents,
    gainCents:
      valueCents === null || costCents === null ? null : valueCents - costCents,
  };
};

type SortableHolding = HoldingWorth & {
  /** When copies were last added. */
  addedAt: Date;
  printing: { id: string; name: string; cardNumber: string; variant: string };
};

const byText = new Intl.Collator("en-US", { numeric: true }).compare;

const byName = (a: SortableHolding, b: SortableHolding): number =>
  byText(a.printing.name, b.printing.name) ||
  byText(a.printing.cardNumber, b.printing.cardNumber) ||
  byText(a.printing.variant, b.printing.variant) ||
  byText(a.printing.id, b.printing.id);

/** The highest first, and whatever isn't known last. */
const highestFirst = (a: number | null, b: number | null): number => {
  if (a === null || b === null) return Number(a === null) - Number(b === null);
  return b - a;
};

const ORDERS: Record<
  CollectionSort,
  (a: SortableHolding, b: SortableHolding) => number
> = {
  value: (a, b) => highestFirst(a.valueCents, b.valueCents),
  gain: (a, b) => highestFirst(a.gainCents, b.gainCents),
  newest: (a, b) => b.addedAt.getTime() - a.addedAt.getTime(),
  name: byName,
};

/** Holdings that come out equal are in order of name. */
export const sortHoldings = <H extends SortableHolding>(
  holdings: readonly H[],
  sort: CollectionSort,
): H[] => [...holdings].sort((a, b) => ORDERS[sort](a, b) || byName(a, b));
