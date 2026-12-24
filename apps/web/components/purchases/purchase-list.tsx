"use client";

import { formatDate } from "@poniglif/core";
import type { PurchaseWithSales } from "@poniglif/db";
import { useRef, useState } from "react";
import type { RemovalResult } from "../../server/purchase-actions";
import { TextButton, TextLink } from "../account/text-link";
import { useIsReady } from "../account/use-is-ready";
import { Box, BoxHeading } from "../box";
import { purchaseHref } from "./hrefs";
import { RemovePurchase } from "./remove-purchase";
import { Toast } from "./toast";
import { purchaseNote, purchaseTitle } from "./wording";

type PurchaseListProps = {
  printingId: string;
  purchases: PurchaseWithSales[];
  remove: (purchaseId: string) => Promise<RemovalResult>;
};

/** One printing's purchases, each with a way to change and remove it. */
export const PurchaseList = ({
  printingId,
  purchases,
  remove,
}: PurchaseListProps) => {
  const [askedId, setAskedId] = useState<string>();
  const [hasRemoved, setHasRemoved] = useState(false);
  const isReady = useIsReady();
  const list = useRef<HTMLDivElement>(null);

  const ask = (id: string) => {
    setAskedId(id);
    setHasRemoved(false);
  };
  const close = (id: string) => {
    setAskedId(undefined);
    document.getElementById(`remove-${id}`)?.focus();
  };

  if (purchases.length === 0 && !hasRemoved) return null;

  return (
    <Box>
      <div ref={list} tabIndex={-1} className="outline-none">
        <BoxHeading>Your Purchases</BoxHeading>
        <div className="mt-3">
          <Toast>{hasRemoved && "Purchase removed."}</Toast>
        </div>
        <ul className="divide-y-2 divide-panel">
          {purchases.map((purchase) => {
            const { id, purchasedOn } = purchase;
            const day = formatDate(purchasedOn);
            return (
              <li key={id} className="py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-x-4.5 gap-y-1">
                  <div>
                    <strong className="font-extrabold">
                      {purchaseTitle(purchase)}
                    </strong>
                    <p className="text-[15px] text-ink-muted">
                      {purchaseNote(purchase)}
                    </p>
                  </div>
                  <div className="flex gap-4.5">
                    <TextLink
                      href={purchaseHref(printingId, id)}
                      aria-label={`Edit the ${day} Purchase`}
                    >
                      Edit
                    </TextLink>
                    <TextButton
                      id={`remove-${id}`}
                      onClick={() => ask(id)}
                      disabled={!isReady}
                      aria-label={`Remove the ${day} Purchase`}
                    >
                      Remove
                    </TextButton>
                  </div>
                </div>
                {askedId === id && (
                  <RemovePurchase
                    purchase={purchase}
                    remove={remove}
                    onClose={() => close(id)}
                    onRemoved={() => {
                      setAskedId(undefined);
                      setHasRemoved(true);
                      list.current?.focus();
                    }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Box>
  );
};
