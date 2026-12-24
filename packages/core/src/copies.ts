/** Copies from one purchase. */
type Copies = {
  purchaseId: string;
  quantity: number;
};

const count = (copies: readonly Copies[]) =>
  copies.reduce((sum, { quantity }) => sum + quantity, 0);

const isSame = (some: readonly Copies[], others: readonly Copies[]) =>
  some.length === others.length &&
  some.every(({ purchaseId, quantity }) =>
    others.some(
      (other) => other.purchaseId === purchaseId && other.quantity === quantity,
    ),
  );

/**
 * Chooses the copies for a sale: the ones from `firstId`, then the oldest.
 * Undefined if there aren't enough. Give what's owned with the oldest first.
 */
export const sellCopies = <C extends Copies>(
  owned: readonly C[],
  quantity: number,
  firstId?: string,
): C[] | undefined => {
  if (quantity > count(owned)) return undefined;

  const isFirst = ({ purchaseId }: C) => purchaseId === firstId;
  const inOrder = [
    ...owned.filter(isFirst),
    ...owned.filter((copies) => !isFirst(copies)),
  ];
  let left = quantity;
  return inOrder.flatMap((copies) => {
    const sold = Math.min(copies.quantity, left);
    left -= sold;
    return sold > 0 ? [{ ...copies, quantity: sold }] : [];
  });
};

/**
 * Which purchase a recorded sale started with. `owned` includes the copies in
 * the sale. Purchases added since can make the pick impossible to repeat, and
 * then it's just one that the sale used.
 */
export const copiesFirstSold = (
  owned: readonly Copies[],
  sold: readonly Copies[],
): string | undefined =>
  owned.find(({ purchaseId }) =>
    isSame(sellCopies(owned, count(sold), purchaseId) ?? [], sold),
  )?.purchaseId ?? sold[0]?.purchaseId;

/**
 * Chooses the copies again for a sale that changes. Leave out `firstId` if the
 * collector didn't pick others: with the same number, the sale then keeps its
 * copies, so its profit can't change because of purchases added later.
 */
export const resellCopies = <C extends Copies>(
  owned: readonly C[],
  sold: readonly C[],
  quantity: number,
  firstId?: string,
): C[] | undefined => {
  const usualId = copiesFirstSold(owned, sold);
  const isSamePick = firstId === undefined || firstId === usualId;
  return isSamePick && quantity === count(sold)
    ? [...sold]
    : sellCopies(owned, quantity, firstId ?? usualId);
};
