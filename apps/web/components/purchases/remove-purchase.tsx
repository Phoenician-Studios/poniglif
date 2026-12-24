"use client";

import { formatDate } from "@poniglif/core";
import type { PurchaseWithSales } from "@poniglif/db";
import { useState } from "react";
import type { RemovalResult } from "../../server/purchase-actions";
import { TextLink } from "../account/text-link";
import { RemoveQuestion } from "../remove-question";
import { copiesText, purchaseTitle } from "./wording";

type RemovePurchaseProps = {
  purchase: PurchaseWithSales;
  /** Where its first sale is, if it has one. */
  saleHref?: string;
  remove: (purchaseId: string) => Promise<RemovalResult>;
  onRemoved: () => void;
  onClose: () => void;
};

/** Asks before removing a purchase, or says why it can't be removed. */
export const RemovePurchase = ({
  purchase,
  saleHref,
  remove,
  onRemoved,
  onClose,
}: RemovePurchaseProps) => {
  const [firstSoldOn, setFirstSoldOn] = useState(purchase.firstSoldOn);
  const sold = purchase.quantity - purchase.remainingQuantity;

  if (firstSoldOn) {
    return (
      <RemoveQuestion title="This Purchase has a sale" onClose={onClose}>
        <p>
          You sold{" "}
          {sold > 0 ? `${copiesText(sold)} from it, the first` : "from it"} on{" "}
          {formatDate(firstSoldOn)}. Remove its sales first, then this Purchase.
        </p>
        {saleHref && (
          <div>
            <TextLink href={saleHref}>Open that sale</TextLink>
          </div>
        )}
      </RemoveQuestion>
    );
  }

  return (
    <RemoveQuestion
      title="Remove this Purchase?"
      onClose={onClose}
      onConfirm={async () => {
        const result = await remove(purchase.id);
        if (result.outcome === "removed") onRemoved();
        else setFirstSoldOn(result.firstSoldOn); // Sold in another window.
      }}
    >
      <p>
        {purchaseTitle(purchase)}, bought {formatDate(purchase.purchasedOn)}.
      </p>
    </RemoveQuestion>
  );
};
