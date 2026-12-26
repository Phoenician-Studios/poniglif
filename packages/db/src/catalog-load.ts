import { and, asc, count, eq, isNull, lt, or, sql } from "drizzle-orm";
import type { Database } from "./index";
import { cardSet, catalogUsage, printing } from "./schema";

/* Saves what a card provider lists. Each step can safely run again. */

type SetToSave = {
  /** What the provider calls it. */
  id: string;
  /** Short, such as "OP05". Another set may already have it. */
  code: string;
  name: string;
};

type SavedSet = {
  code: string;
  provider: string | null;
  providerId: string | null;
};

/** The set's own code, or "OP05-2" when another set has it already. */
const freeCode = (wanted: string, taken: Set<string>): string => {
  let code = wanted;
  for (let copy = 2; taken.has(code); copy += 1) code = `${wanted}-${copy}`;
  return code;
};

/**
 * Adds new sets and corrects the names of known ones. A set keeps its code
 * forever, because printings point to it.
 */
export const saveSets = async (
  db: Database,
  provider: string,
  sets: SetToSave[],
): Promise<void> => {
  const saved: SavedSet[] = await db
    .select({
      code: cardSet.code,
      provider: cardSet.provider,
      providerId: cardSet.providerId,
    })
    .from(cardSet);
  const codes = new Map(
    saved
      .filter((set) => set.provider === provider)
      .map(({ providerId, code }) => [providerId, code]),
  );
  const taken = new Set(saved.map(({ code }) => code));

  // The main set has the shortest name, so it gets the plain code.
  const byLength = [...sets].sort(
    (first, second) => first.name.length - second.name.length,
  );
  for (const { id, code, name } of byLength) {
    if (codes.has(id)) continue;
    const own = freeCode(code, taken);
    codes.set(id, own);
    taken.add(own);
    await db
      .insert(cardSet)
      .values({ code: own, name, provider, providerId: id })
      .onConflictDoNothing();
  }

  const rows = JSON.stringify(sets.map(({ id, name }) => ({ id, name })));
  await db.run(sql`
    update card_set set name = listed.value ->> 'name'
    from json_each(${rows}) as listed
    where card_set.provider = ${provider}
      and card_set.provider_id = listed.value ->> 'id'
      and card_set.name <> listed.value ->> 'name'`);
};

export type SetToLoad = {
  code: string;
  name: string;
  /** What the provider calls it. */
  providerId: string;
  /** Listed printings we have now. */
  printings: number;
};

/** A provider's sets, the ones never loaded first and then the oldest. */
export const listSetsToLoad = async (
  db: Database,
  provider: string,
): Promise<SetToLoad[]> => {
  const sets = await db
    .select({
      code: cardSet.code,
      name: cardSet.name,
      providerId: cardSet.providerId,
      printings: count(printing.id),
    })
    .from(cardSet)
    .leftJoin(
      printing,
      and(
        eq(printing.setCode, cardSet.code),
        eq(printing.provider, provider),
        isNull(printing.hiddenAt),
      ),
    )
    .where(eq(cardSet.provider, provider))
    .groupBy(cardSet.code)
    .orderBy(asc(cardSet.loadedAt), asc(cardSet.code));
  return sets.map((set) => ({ ...set, providerId: set.providerId! }));
};

type PrintingToSave = {
  /** The provider's id for it. */
  id: string;
  cardNumber: string;
  name: string;
  variant: string;
  rarity: string;
  language: string;
  imageUrl: string | null;
};

type PrintingsToSave = {
  provider: string;
  setCode: string;
  /** When this load of the set started. */
  loadStartedAt: Date;
  /** Whether people may see the provider's pictures. */
  arePicturesShown: boolean;
  printings: PrintingToSave[];
};

/** "OP05" for OP05-119. Promo numbers, such as P-001, name no real set. */
const homeSetOf = (cardNumber: string) => cardNumber.split("-")[0];

/**
 * Adds new printings and corrects known ones. A printing keeps our own id, so
 * nobody's collection changes. A known card only has its name corrected, because
 * its details can come from somewhere else.
 */
export const savePrintings = async (
  db: Database,
  {
    provider,
    setCode,
    loadStartedAt,
    arePicturesShown,
    printings,
  }: PrintingsToSave,
): Promise<void> => {
  if (printings.length === 0) return;

  // The provider can spell a name differently on a reprint, so the regular
  // printing in the card's own set decides.
  const isNamedBy = ({ cardNumber, variant }: PrintingToSave) =>
    homeSetOf(cardNumber) === setCode && variant === "Regular";
  const rows = JSON.stringify(
    printings.map((row) => ({
      ...row,
      newId: crypto.randomUUID(),
      namesCard: isNamedBy(row),
    })),
  );

  await db.run(sql`
    insert into card (number, name, type, colors, traits)
    select value ->> 'cardNumber', value ->> 'name', 'unknown', '[]', '[]'
    from json_each(${rows})
    where true
    order by value ->> 'namesCard' desc, key
    on conflict (number) do nothing`);
  await db.run(sql`
    update card set name = listed.value ->> 'name'
    from json_each(${rows}) as listed
    where card.number = listed.value ->> 'cardNumber'
      and listed.value ->> 'namesCard'
      and card.name <> listed.value ->> 'name'`);
  await db.run(sql`
    insert into printing (
      id, card_number, set_code, rarity, variant, language, image_link,
      image_ref, provider, provider_id, seen_at
    )
    select
      value ->> 'newId', value ->> 'cardNumber', ${setCode},
      value ->> 'rarity', value ->> 'variant', value ->> 'language',
      value ->> 'imageUrl', iif(${arePicturesShown ? 1 : 0}, value ->> 'imageUrl', null),
      ${provider}, value ->> 'id',
      ${loadStartedAt.getTime()}
    from json_each(${rows})
    where true
    on conflict (provider, provider_id) do update set
      card_number = excluded.card_number,
      set_code = excluded.set_code,
      rarity = excluded.rarity,
      variant = excluded.variant,
      language = excluded.language,
      image_link = excluded.image_link,
      image_ref = excluded.image_ref,
      seen_at = excluded.seen_at,
      hidden_at = null`);
};

type FinishedSet = Pick<
  PrintingsToSave,
  "provider" | "setCode" | "loadStartedAt"
>;

/** Too many printings vanished at once, so it's more likely a mistake. */
export class IncompleteSetError extends Error {
  override name = "IncompleteSetError";
}

/**
 * Marks a set as loaded once every page is saved. Printings that the load didn't
 * have are hidden, never deleted. If that's more than half of the set, it changes
 * nothing and throws.
 */
export const finishSet = async (
  db: Database,
  { provider, setCode, loadStartedAt }: FinishedSet,
): Promise<{ hidden: number }> => {
  const isInSet = and(
    eq(printing.provider, provider),
    eq(printing.setCode, setCode),
    isNull(printing.hiddenAt),
  );
  const isMissing = or(
    isNull(printing.seenAt),
    lt(printing.seenAt, loadStartedAt),
  );

  const [found] = await db
    .select({
      total: count(),
      missing: sql<number>`coalesce(sum(${isMissing}), 0)`,
    })
    .from(printing)
    .where(isInSet);
  const { total, missing } = found!;
  if (missing > total / 2) {
    throw new IncompleteSetError(`${missing} of ${total} printings are gone.`);
  }

  await db.batch([
    db
      .update(printing)
      .set({ hiddenAt: loadStartedAt })
      .where(and(isInSet, isMissing)),
    db
      .update(cardSet)
      .set({ loadedAt: loadStartedAt })
      .where(eq(cardSet.code, setCode)),
  ]);
  return { hidden: missing };
};

/** Shows the provider's pictures on every page, or none of them. */
export const showPictures = async (
  db: Database,
  provider: string,
  isAllowed: boolean,
): Promise<void> => {
  const wanted = isAllowed ? printing.imageLink : sql`null`;
  await db
    .update(printing)
    .set({ imageRef: wanted })
    .where(
      and(
        eq(printing.provider, provider),
        sql`${printing.imageRef} is not ${wanted}`,
      ),
    );
};

type ProviderDay = {
  provider: string;
  /** A UTC day, such as "2026-12-26". */
  day: string;
};

/** How many of a provider's cards the load took on a day. */
export const countLoadedCards = async (
  db: Database,
  { provider, day }: ProviderDay,
): Promise<number> => {
  const [usage] = await db
    .select({ cards: catalogUsage.cards })
    .from(catalogUsage)
    .where(and(eq(catalogUsage.provider, provider), eq(catalogUsage.day, day)));
  return usage?.cards ?? 0;
};

export const addLoadedCards = async (
  db: Database,
  { cards, ...providerDay }: ProviderDay & { cards: number },
): Promise<void> => {
  await db
    .insert(catalogUsage)
    .values({ ...providerDay, cards })
    .onConflictDoUpdate({
      target: [catalogUsage.provider, catalogUsage.day],
      set: { cards: sql`${catalogUsage.cards} + ${cards}` },
    });
};
