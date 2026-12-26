import { resellCopies, sellCopies } from "@poniglif/core";
import {
  type SQL,
  and,
  asc,
  desc,
  eq,
  exists,
  getTableColumns,
  gt,
  gte,
  inArray,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { type CatalogPrinting, printingColumns } from "./catalog";
import {
  type DeckCardSearch,
  type DeckCardSearchResult,
  findDeckCards,
} from "./deck-cards";
import { decksOf } from "./decks";
import { inList } from "./in-list";
import type { Database } from "./index";
import { type RecentSale, pricedOnFor } from "./market-sales";
import {
  card,
  cardSet,
  disposal,
  disposalAllocation,
  importBatch,
  marketSale,
  printing,
  purchase,
  salesCheck,
} from "./schema";

export type Purchase = typeof purchase.$inferSelect;

/** What a collector can change about a purchase after adding it. */
export type PurchaseDetails = Pick<
  Purchase,
  "quantity" | "costCents" | "purchasedOn" | "condition"
>;
export type NewPurchase = PurchaseDetails & Pick<Purchase, "printingId">;

/** With the date of the first sale from it, or null if none is sold. */
export type PurchaseWithSales = Purchase & { firstSoldOn: string | null };

export type OwnedPrinting = {
  printing: CatalogPrinting;
  /** Only the ones with copies left. */
  purchases: Purchase[];
};

export type PurchaseChange =
  | { outcome: "changed"; purchase: Purchase }
  | { outcome: "missing" }
  | { outcome: "fewer-than-sold"; soldQuantity: number }
  | { outcome: "after-sale"; firstSoldOn: string };

export type PurchaseDeletion =
  | { outcome: "deleted" }
  | { outcome: "missing" }
  | { outcome: "has-sales"; firstSoldOn: string };

export type Disposal = typeof disposal.$inferSelect;

/** Copies from one purchase, with what each of them cost. */
export type CopiesFrom = Pick<Purchase, "costCents" | "purchasedOn"> & {
  purchaseId: string;
  quantity: number;
};

/** With the copies that were sold, oldest first. */
export type DisposalWithCopies = Disposal & { copies: CopiesFrom[] };

/** What a collector says about a disposal. */
export type DisposalDetails = Pick<
  Disposal,
  "quantity" | "priceCents" | "feeCents" | "soldOn"
> & {
  /**
   * The purchase to take copies from first. Without it, a new disposal starts
   * with the oldest, and one that changes keeps its pick.
   */
  firstPurchaseId?: string;
};

export type NewDisposal = DisposalDetails & Pick<Disposal, "printingId">;

export type DisposalRefusal =
  | { outcome: "not-enough"; ownedQuantity: number }
  | { outcome: "before-purchase"; purchasedOn: string }
  /** None of the copies owned are from the purchase to sell from first. */
  | { outcome: "no-such-copies" };

export type DisposalResult =
  { outcome: "saved"; disposal: DisposalWithCopies } | DisposalRefusal;

/** How often to choose copies again when they change at the same moment. */
const MOST_TRIES = 4;

/** D1 takes at most 100 values in a statement, and each row here has three. */
const ROWS_PER_INSERT = 30;

/** The database refused a change that would break one of its rules. */
const isRefusedByDatabase = (error: unknown): boolean =>
  error instanceof Error &&
  (/constraint failed/i.test(error.message) ||
    isRefusedByDatabase(error.cause));

export type NewImport = Pick<
  typeof importBatch.$inferSelect,
  "fingerprint" | "unmatchedRows" | "skippedRows"
> & {
  purchases: NewPurchase[];
  /**
   * The last import of this file that the collector knows about, or null. The
   * file is saved only if there's none after it, so a repeated request can't
   * save it twice.
   */
  knownImportAt: Date | null;
};

export type ImportResult =
  /** The new purchases' ids, in the order they were given. */
  | { outcome: "imported"; purchaseIds: string[] }
  | { outcome: "imported-before"; importedAt: Date };

const soldQuantity = sql<number>`(${purchase.quantity} - ${purchase.remainingQuantity})`;

/** Written out, because Drizzle leaves the table off a name like "id". */
const firstSoldOn = sql<string | null>`(
  select min(sale.sold_on)
  from disposal_allocation part
  join disposal sale on sale.id = part.disposal_id
  where part.purchase_id = purchase.id
)`;

const oldestFirst = [
  asc(purchase.purchasedOn),
  asc(purchase.createdAt),
  asc(purchase.id),
];

/** How many copies a disposal took from the purchase that's being updated. */
const quantityIn = (disposalId: string) => sql`(
  select part.quantity
  from disposal_allocation part
  where part.disposal_id = ${disposalId} and part.purchase_id = purchase.id
)`;

/** Only these, so nothing else that was sent can reach the table. */
const columnsOf = ({
  quantity,
  priceCents,
  feeCents,
  soldOn,
}: DisposalDetails) => ({ quantity, priceCents, feeCents, soldOn });

const whyRefused = (
  { soldOn, firstPurchaseId }: DisposalDetails,
  owned: CopiesFrom[],
  copies: CopiesFrom[] | undefined,
): DisposalRefusal | undefined => {
  if (!copies) {
    const ownedQuantity = owned.reduce((sum, { quantity }) => {
      return sum + quantity;
    }, 0);
    return { outcome: "not-enough", ownedQuantity };
  }
  if (
    firstPurchaseId !== undefined &&
    !owned.some(({ purchaseId }) => purchaseId === firstPurchaseId)
  ) {
    return { outcome: "no-such-copies" };
  }
  const tooNew = copies.find(({ purchasedOn }) => purchasedOn > soldOn);
  return (
    tooNew && { outcome: "before-purchase", purchasedOn: tooNew.purchasedOn }
  );
};

const savedAs = (row: Disposal, copies: CopiesFrom[]): DisposalResult => ({
  outcome: "saved",
  disposal: { ...row, copies },
});

/** Runs it again when something else changed the same copies first. */
const tryAgainIfRefused = async <Result>(
  run: () => Promise<Result>,
): Promise<Result> => {
  for (let tries = 1; ; tries += 1) {
    try {
      return await run();
    } catch (error) {
      if (tries === MOST_TRIES || !isRefusedByDatabase(error)) throw error;
    }
  }
};

/**
 * The only way to one collector's private data. Everything here works on that
 * collector's rows and no one else's, so pages and API routes must use it
 * instead of the tables. A lint rule checks that they do.
 *
 * Get the id from the signed-in session, never from what the browser sent.
 */
export const collectionOf = (db: Database, collectorId: string) => {
  if (!collectorId) throw new Error("A collection needs a collector.");

  const myPurchase = (id: string) =>
    and(eq(purchase.id, id), eq(purchase.userId, collectorId));

  const isOwned = and(
    eq(purchase.userId, collectorId),
    gt(purchase.remainingQuantity, 0),
  );

  const findPurchaseWithSales = async (
    id: string,
  ): Promise<PurchaseWithSales | undefined> => {
    const [row] = await db
      .select({ ...getTableColumns(purchase), firstSoldOn })
      .from(purchase)
      .where(myPurchase(id));
    return row;
  };

  const myDisposal = (id: string) =>
    and(eq(disposal.id, id), eq(disposal.userId, collectorId));

  /** Both reads are in one batch, so a change can't come between them. */
  const readDisposals = async (which?: SQL): Promise<DisposalWithCopies[]> => {
    const mine = and(eq(disposal.userId, collectorId), which);
    const [rows, copies] = await db.batch([
      db
        .select()
        .from(disposal)
        .where(mine)
        .orderBy(desc(disposal.soldOn), desc(disposal.createdAt), disposal.id),
      db
        .select({
          disposalId: disposalAllocation.disposalId,
          purchaseId: disposalAllocation.purchaseId,
          quantity: disposalAllocation.quantity,
          costCents: purchase.costCents,
          purchasedOn: purchase.purchasedOn,
        })
        .from(disposalAllocation)
        .innerJoin(disposal, eq(disposal.id, disposalAllocation.disposalId))
        .innerJoin(purchase, eq(purchase.id, disposalAllocation.purchaseId))
        .where(mine)
        .orderBy(...oldestFirst),
    ]);

    const copiesOf = new Map<string, CopiesFrom[]>(
      rows.map(({ id }) => [id, []]),
    );
    for (const { disposalId, ...from } of copies) {
      copiesOf.get(disposalId)?.push(from);
    }
    return rows.map((row) => ({ ...row, copies: copiesOf.get(row.id) ?? [] }));
  };

  const findDisposal = async (
    id: string,
  ): Promise<DisposalWithCopies | undefined> =>
    (await readDisposals(eq(disposal.id, id)))[0];

  const listCopiesToSell = (
    printingId: string,
    disposalId?: string,
  ): Promise<CopiesFrom[]> => {
    const inDisposal = disposalId
      ? sql`coalesce((
          select part.quantity
          from disposal_allocation part
          where part.disposal_id = ${disposalId}
            and part.purchase_id = purchase.id
        ), 0)`
      : sql`0`;
    const available = sql<number>`(${purchase.remainingQuantity} + ${inDisposal})`;

    return db
      .select({
        purchaseId: purchase.id,
        quantity: available,
        costCents: purchase.costCents,
        purchasedOn: purchase.purchasedOn,
      })
      .from(purchase)
      .where(
        and(
          eq(purchase.userId, collectorId),
          eq(purchase.printingId, printingId),
          gt(available, 0),
        ),
      )
      .orderBy(...oldestFirst);
  };

  /** The purchases that one of this collector's disposals took copies from. */
  const usedBy = (disposalId: string) =>
    and(
      eq(purchase.userId, collectorId),
      exists(
        db
          .select({ found: sql`1` })
          .from(disposalAllocation)
          .where(
            and(
              eq(disposalAllocation.disposalId, disposalId),
              eq(disposalAllocation.purchaseId, purchase.id),
            ),
          ),
      ),
    );

  const giveCopiesBack = (disposalId: string) =>
    db
      .update(purchase)
      .set({
        remainingQuantity: sql`${purchase.remainingQuantity} + ${quantityIn(disposalId)}`,
      })
      .where(usedBy(disposalId));

  /**
   * Statements for the batch that saves a disposal. The rest of the batch is
   * undone if a copy isn't there any more, or was bought after the sale: the
   * remaining number would go below 0, which the table doesn't allow.
   */
  const takeCopies = (
    disposalId: string,
    soldOn: string,
    copies: CopiesFrom[],
  ) => [
    ...Array.from(
      { length: Math.ceil(copies.length / ROWS_PER_INSERT) },
      (_, index) =>
        db.insert(disposalAllocation).values(
          copies
            .slice(index * ROWS_PER_INSERT, (index + 1) * ROWS_PER_INSERT)
            .map(({ purchaseId, quantity }) => ({
              disposalId,
              purchaseId,
              quantity,
            })),
        ),
    ),
    db
      .update(purchase)
      .set({
        remainingQuantity: sql`case when ${purchase.purchasedOn} <= ${soldOn} then ${purchase.remainingQuantity} - ${quantityIn(disposalId)} else -1 end`,
      })
      .where(usedBy(disposalId)),
  ];

  /** When this collector last imported a file, by its fingerprint. */
  const findLastImport = async (
    fingerprint: string,
  ): Promise<Date | undefined> => {
    const [last] = await db
      .select({ createdAt: importBatch.createdAt })
      .from(importBatch)
      .where(
        and(
          eq(importBatch.userId, collectorId),
          eq(importBatch.fingerprint, fingerprint),
        ),
      )
      .orderBy(desc(importBatch.createdAt))
      .limit(1);
    return last?.createdAt;
  };

  return {
    decks: decksOf(db, collectorId),

    /** Copies owned now, without the ones already sold. */
    countCards: async (): Promise<number> => {
      const [row] = await db
        .select({
          copies: sql<number>`coalesce(sum(${purchase.remainingQuantity}), 0)`,
        })
        .from(purchase)
        .where(eq(purchase.userId, collectorId));
      return row?.copies ?? 0;
    },

    /**
     * Copies owned now of these cards, of every printing together. Cards that
     * aren't owned are left out.
     */
    countCopiesOf: async (
      cardNumbers: string[],
    ): Promise<Map<string, number>> => {
      const rows = await db
        .select({
          cardNumber: printing.cardNumber,
          copies: sql<number>`sum(${purchase.remainingQuantity})`,
        })
        .from(purchase)
        .innerJoin(printing, eq(printing.id, purchase.printingId))
        .where(and(isOwned, inArray(printing.cardNumber, inList(cardNumbers))))
        .groupBy(printing.cardNumber);
      return new Map(
        rows.map(({ cardNumber, copies }) => [cardNumber, copies]),
      );
    },

    /** Like searchDeckCards, with only the cards owned now. */
    searchDeckCards: (search?: DeckCardSearch): Promise<DeckCardSearchResult> =>
      findDeckCards(
        db,
        search,
        inArray(
          card.number,
          db
            .select({ number: printing.cardNumber })
            .from(purchase)
            .innerJoin(printing, eq(printing.id, purchase.printingId))
            .where(isOwned),
        ),
      ),

    listPurchases: () =>
      db
        .select()
        .from(purchase)
        .where(eq(purchase.userId, collectorId))
        .orderBy(desc(purchase.purchasedOn), purchase.id),

    /** One printing's purchases, newest first. */
    listPurchasesOf: (printingId: string): Promise<PurchaseWithSales[]> =>
      db
        .select({ ...getTableColumns(purchase), firstSoldOn })
        .from(purchase)
        .where(
          and(
            eq(purchase.userId, collectorId),
            eq(purchase.printingId, printingId),
          ),
        )
        .orderBy(
          desc(purchase.purchasedOn),
          desc(purchase.createdAt),
          purchase.id,
        ),

    /** Every printing with copies left, and the purchases they're from. */
    listOwnedPrintings: async (): Promise<OwnedPrinting[]> => {
      const rows = await db
        .select({ printing: printingColumns, purchase })
        .from(purchase)
        .innerJoin(printing, eq(printing.id, purchase.printingId))
        .innerJoin(card, eq(card.number, printing.cardNumber))
        .innerJoin(cardSet, eq(cardSet.code, printing.setCode))
        .where(isOwned)
        .orderBy(purchase.printingId, purchase.purchasedOn, purchase.id);

      const owned = new Map<string, OwnedPrinting>();
      for (const row of rows) {
        const known = owned.get(row.printing.id);
        if (known) known.purchases.push(row.purchase);
        else {
          owned.set(row.printing.id, {
            printing: row.printing,
            purchases: [row.purchase],
          });
        }
      }
      return [...owned.values()];
    },

    /** The market's sales behind the prices of the printings owned now. */
    listMarketSalesOfOwned: (
      today: string,
      days: number,
    ): Promise<RecentSale[]> => {
      const pricedOn = pricedOnFor(today);
      return db
        .select({
          printingId: marketSale.printingId,
          priceCents: marketSale.priceCents,
          soldOn: marketSale.soldOn,
          pricedOn,
        })
        .from(marketSale)
        .innerJoin(printing, eq(printing.id, marketSale.printingId))
        .leftJoin(salesCheck, eq(salesCheck.cardNumber, printing.cardNumber))
        .where(
          and(
            // Not a list of ids, because D1 takes at most 100 values.
            inArray(
              marketSale.printingId,
              db
                .select({ id: purchase.printingId })
                .from(purchase)
                .where(isOwned),
            ),
            gte(marketSale.soldOn, sql`date(${pricedOn}, ${`-${days} days`})`),
            lte(marketSale.soldOn, pricedOn),
          ),
        );
    },

    findPurchase: findPurchaseWithSales,

    addPurchase: async (details: NewPurchase): Promise<Purchase> => {
      const { printingId, quantity, costCents, purchasedOn, condition } =
        details;
      const [row] = await db
        .insert(purchase)
        .values({
          userId: collectorId,
          printingId,
          quantity,
          remainingQuantity: quantity,
          costCents,
          purchasedOn,
          condition,
        })
        .returning();
      return row!;
    },

    findLastImport,

    /**
     * Saves every purchase from a file, or none. The rows go in as one piece of
     * JSON, because D1 takes at most 100 values per statement. The check for an
     * earlier import is part of the insert, so pressing twice can't get past it.
     */
    importPurchases: async ({
      fingerprint,
      unmatchedRows,
      skippedRows,
      purchases,
      knownImportAt,
    }: NewImport): Promise<ImportResult> => {
      const batchId = crypto.randomUUID();
      const known = knownImportAt?.getTime() ?? null;
      const now = Date.now();
      const rows = purchases.map((details) => ({
        ...details,
        id: crypto.randomUUID(),
      }));

      // Each select gives every column of its table, in the schema's order.
      // An import is always later than the one before it, even by a millisecond.
      const [saved] = await db.batch([
        db
          .insert(importBatch)
          .select(
            sql`select ${batchId}, ${collectorId}, ${fingerprint}, ${rows.length}, ${unmatchedRows}, ${skippedRows}, max(${now}, coalesce(last.at + 1, 0))
              from (
                select max(created_at) as at from import_batch
                where user_id = ${collectorId} and fingerprint = ${fingerprint}
              ) as last
              where last.at is null or last.at = ${known}`,
          )
          .returning({ id: importBatch.id }),
        db.insert(purchase).select(
          sql`select value ->> 'id', ${collectorId}, value ->> 'printingId',
                value ->> 'quantity', value ->> 'quantity', value ->> 'costCents',
                value ->> 'purchasedOn', value ->> 'condition', ${now}
              from json_each(${JSON.stringify(rows)})
              where exists (select 1 from import_batch where id = ${batchId})`,
        ),
      ]);
      if (saved.length > 0) {
        return { outcome: "imported", purchaseIds: rows.map(({ id }) => id) };
      }

      const importedAt = await findLastImport(fingerprint);
      return { outcome: "imported-before", importedAt: importedAt! };
    },

    /**
     * The rules about sold copies are part of the update itself, so a sale
     * recorded at the same moment can't slip in between.
     */
    changePurchase: async (
      id: string,
      details: PurchaseDetails,
    ): Promise<PurchaseChange> => {
      const { quantity, costCents, purchasedOn, condition } = details;
      const [changed] = await db
        .update(purchase)
        .set({
          quantity,
          remainingQuantity: sql`${quantity} - ${soldQuantity}`,
          costCents,
          purchasedOn,
          condition,
        })
        .where(
          and(
            myPurchase(id),
            lte(soldQuantity, quantity),
            or(isNull(firstSoldOn), gte(firstSoldOn, purchasedOn)),
          ),
        )
        .returning();
      if (changed) return { outcome: "changed", purchase: changed };

      const refused = await findPurchaseWithSales(id);
      if (!refused) return { outcome: "missing" };
      const sold = refused.quantity - refused.remainingQuantity;
      return sold > quantity || !refused.firstSoldOn
        ? { outcome: "fewer-than-sold", soldQuantity: sold }
        : { outcome: "after-sale", firstSoldOn: refused.firstSoldOn };
    },

    deletePurchase: async (id: string): Promise<PurchaseDeletion> => {
      const deleted = await db
        .delete(purchase)
        .where(and(myPurchase(id), isNull(firstSoldOn)))
        .returning({ id: purchase.id });
      if (deleted.length > 0) return { outcome: "deleted" };

      const refused = await findPurchaseWithSales(id);
      return refused?.firstSoldOn
        ? { outcome: "has-sales", firstSoldOn: refused.firstSoldOn }
        : { outcome: "missing" };
    },

    /** Every disposal, newest first. */
    listDisposals: () => readDisposals(),

    /** One printing's disposals, newest first. */
    listDisposalsOf: (printingId: string) =>
      readDisposals(eq(disposal.printingId, printingId)),

    findDisposal,

    /**
     * The copies of a printing that can be sold, oldest first. For a disposal
     * that's being changed, its own copies count too.
     */
    listCopiesToSell,

    /**
     * Chooses the copies and saves the disposal. The database refuses it if
     * they were sold, removed or given a later date in the meantime, and then
     * the copies are chosen again.
     */
    addDisposal: (details: NewDisposal): Promise<DisposalResult> =>
      tryAgainIfRefused(async () => {
        const { printingId, firstPurchaseId } = details;
        const owned = await listCopiesToSell(printingId);
        const copies = sellCopies(owned, details.quantity, firstPurchaseId);
        const refusal = whyRefused(details, owned, copies);
        if (refusal) return refusal;

        const id = crypto.randomUUID();
        const [[row]] = await db.batch([
          db
            .insert(disposal)
            .values({
              id,
              userId: collectorId,
              printingId,
              ...columnsOf(details),
            })
            .returning(),
          ...takeCopies(id, details.soldOn, copies!),
        ]);
        return savedAs(row!, copies!);
      }),

    /** Gives the old copies back and takes the new ones, all in one step. */
    changeDisposal: (
      id: string,
      details: DisposalDetails,
    ): Promise<DisposalResult | { outcome: "missing" }> =>
      tryAgainIfRefused(async () => {
        const before = await findDisposal(id);
        if (!before) return { outcome: "missing" };

        const owned = await listCopiesToSell(before.printingId, id);
        const copies = resellCopies(
          owned,
          before.copies,
          details.quantity,
          details.firstPurchaseId,
        );
        const refusal = whyRefused(details, owned, copies);
        if (refusal) return refusal;

        const [[row]] = await db.batch([
          db
            .update(disposal)
            .set(columnsOf(details))
            .where(myDisposal(id))
            .returning(),
          giveCopiesBack(id),
          db
            .delete(disposalAllocation)
            .where(eq(disposalAllocation.disposalId, id)),
          ...takeCopies(id, details.soldOn, copies!),
        ]);
        return savedAs(row!, copies!);
      }),

    /** Its copies go back to the purchases they came from. */
    deleteDisposal: async (id: string): Promise<boolean> => {
      const [, deleted] = await db.batch([
        giveCopiesBack(id),
        db
          .delete(disposal)
          .where(myDisposal(id))
          .returning({ id: disposal.id }),
      ]);
      return deleted.length > 0;
    },
  };
};

export type Collection = ReturnType<typeof collectionOf>;
