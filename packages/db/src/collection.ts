import {
  and,
  desc,
  eq,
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
import type { Database } from "./index";
import {
  card,
  cardSet,
  disposal,
  marketSale,
  printing,
  purchase,
} from "./schema";

export type Purchase = typeof purchase.$inferSelect;

/** What a collector can change about a purchase after adding it. */
export type PurchaseDetails = Pick<
  Purchase,
  "quantity" | "costCents" | "purchasedOn" | "condition"
>;
type NewPurchase = PurchaseDetails & Pick<Purchase, "printingId">;

/** With the date of the first sale from it, or null if none is sold. */
export type PurchaseWithSales = Purchase & { firstSoldOn: string | null };

export type OwnedPrinting = {
  printing: CatalogPrinting;
  /** Only the ones with copies left. */
  purchases: Purchase[];
};

type RecentSale = {
  printingId: string;
  priceCents: number;
  /** A plain date, such as "2026-12-24". */
  soldOn: string;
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

const soldQuantity = sql<number>`(${purchase.quantity} - ${purchase.remainingQuantity})`;

/** Written out, because Drizzle leaves the table off a name like "id". */
const firstSoldOn = sql<string | null>`(
  select min(sale.sold_on)
  from disposal_allocation part
  join disposal sale on sale.id = part.disposal_id
  where part.purchase_id = purchase.id
)`;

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

  return {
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

    /** The market's sales of the printings owned now, on and between two days. */
    listMarketSalesOfOwned: (
      firstDay: string,
      lastDay: string,
    ): Promise<RecentSale[]> =>
      db
        .select({
          printingId: marketSale.printingId,
          priceCents: marketSale.priceCents,
          soldOn: marketSale.soldOn,
        })
        .from(marketSale)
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
            gte(marketSale.soldOn, firstDay),
            lte(marketSale.soldOn, lastDay),
          ),
        ),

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

    listDisposals: () =>
      db
        .select()
        .from(disposal)
        .where(eq(disposal.userId, collectorId))
        .orderBy(desc(disposal.soldOn), disposal.id),
  };
};

export type Collection = ReturnType<typeof collectionOf>;
