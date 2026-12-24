"use client";

import { formatDate } from "@poniglif/core";
import type { PurchaseWithSales } from "@poniglif/db";
import { useId, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import type { RemovalResult } from "../../server/purchase-actions";
import { Button, ButtonRow } from "../button";
import { copiesText, purchaseTitle } from "./wording";

type RemovePurchaseProps = {
  purchase: PurchaseWithSales;
  remove: (purchaseId: string) => Promise<RemovalResult>;
  onRemoved: () => void;
  onClose: () => void;
};

/** Asks before removing a purchase, or says why it can't be removed. */
export const RemovePurchase = ({
  purchase,
  remove,
  onRemoved,
  onClose,
}: RemovePurchaseProps) => {
  const titleId = useId();
  const [firstSoldOn, setFirstSoldOn] = useState(purchase.firstSoldOn);
  const [hasFailed, setHasFailed] = useState(false);
  const [isRemoving, startRemoving] = useTransition();
  const sold = purchase.quantity - purchase.remainingQuantity;

  const confirm = () =>
    startRemoving(async () => {
      setHasFailed(false);
      try {
        const result = await remove(purchase.id);
        if (result.outcome === "removed") onRemoved();
        else setFirstSoldOn(result.firstSoldOn); // Sold in another window.
      } catch (error) {
        unstable_rethrow(error);
        setHasFailed(true);
      }
    });

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="mt-1 mb-3.5 grid animate-rise gap-3 rounded-[22px] border-3 border-danger px-5 py-4.5"
    >
      <strong
        id={titleId}
        tabIndex={-1}
        ref={focusOnce}
        className="font-extrabold outline-none"
      >
        {firstSoldOn ? "This Purchase has a sale" : "Remove this Purchase?"}
      </strong>
      <p>
        {firstSoldOn
          ? `You sold ${sold > 0 ? `${copiesText(sold)} from it, the first` : "from it"} on ${formatDate(firstSoldOn)}. Remove its sales first, then this Purchase.`
          : `${purchaseTitle(purchase)}, bought ${formatDate(purchase.purchasedOn)}.`}
      </p>
      {hasFailed && (
        <p role="alert" className="font-bold text-danger">
          That didn’t work. Check your connection and try again.
        </p>
      )}
      <ButtonRow>
        {!firstSoldOn && (
          <Button variant="danger" onClick={confirm} disabled={isRemoving}>
            {isRemoving ? "Removing…" : "Remove"}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          {firstSoldOn ? "OK" : "Keep it"}
        </Button>
      </ButtonRow>
    </div>
  );
};

/** So the keyboard and screen readers land on the question. */
const focusOnce = (element: HTMLElement | null) => element?.focus();
