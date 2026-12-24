"use client";

import { formatDate } from "@poniglif/core";
import type { PurchaseWithSales } from "@poniglif/db";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { RemovalResult } from "../../server/purchase-actions";
import { TextButton, TextLink } from "../account/text-link";
import { useIsReady } from "../account/use-is-ready";
import { cardHref } from "../card-href";
import { RemovePurchase } from "./remove-purchase";

type RemoveFromEditProps = {
  purchase: PurchaseWithSales;
  /** Where its first sale is, if it has one. */
  saleHref?: string;
  remove: (purchaseId: string) => Promise<RemovalResult>;
};

/** Below the form for changing a purchase. */
export const RemoveFromEdit = ({
  purchase,
  saleHref,
  remove,
}: RemoveFromEditProps) => {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const isReady = useIsReady();
  const { firstSoldOn } = purchase;

  return (
    <div className="mt-6.5 border-t-2 border-panel pt-4.5">
      {firstSoldOn ? (
        <>
          <p>
            You can’t remove this Purchase while a sale uses it. Remove the sale
            from {formatDate(firstSoldOn)} first.
          </p>
          {saleHref && <TextLink href={saleHref}>Open that sale</TextLink>}
        </>
      ) : isAsking ? (
        <RemovePurchase
          purchase={purchase}
          remove={remove}
          onClose={() => setIsAsking(false)}
          onRemoved={() => router.replace(cardHref(purchase.printingId))}
        />
      ) : (
        <TextButton onClick={() => setIsAsking(true)} disabled={!isReady}>
          Remove this Purchase
        </TextButton>
      )}
    </div>
  );
};
