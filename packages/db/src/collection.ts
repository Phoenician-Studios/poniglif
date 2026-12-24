import { and, desc, eq, sql } from "drizzle-orm";
import type { Database } from "./index";
import { disposal, purchase } from "./schema";

type NewPurchase = Pick<
  typeof purchase.$inferInsert,
  "printingId" | "quantity" | "costCents" | "purchasedOn"
>;
type PurchaseDetails = Pick<NewPurchase, "costCents" | "purchasedOn">;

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

    findPurchase: async (id: string) => {
      const [row] = await db.select().from(purchase).where(myPurchase(id));
      return row;
    },

    addPurchase: async (details: NewPurchase) => {
      const { printingId, quantity, costCents, purchasedOn } = details;
      const [row] = await db
        .insert(purchase)
        .values({
          userId: collectorId,
          printingId,
          quantity,
          remainingQuantity: quantity,
          costCents,
          purchasedOn,
        })
        .returning();
      return row!;
    },

    /** Gives back nothing if the purchase isn't this collector's. */
    changePurchase: async (id: string, details: Partial<PurchaseDetails>) => {
      const { costCents, purchasedOn } = details;
      const [row] = await db
        .update(purchase)
        .set({ costCents, purchasedOn })
        .where(myPurchase(id))
        .returning();
      return row;
    },

    /** Says whether there was a purchase of this collector's to delete. */
    deletePurchase: async (id: string): Promise<boolean> => {
      const deleted = await db
        .delete(purchase)
        .where(myPurchase(id))
        .returning({ id: purchase.id });
      return deleted.length > 0;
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
