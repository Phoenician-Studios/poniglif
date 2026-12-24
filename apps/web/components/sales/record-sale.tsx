"use client";

import type { SaleProfit } from "@poniglif/core";
import type { CopiesFrom } from "@poniglif/db";
import { useState } from "react";
import type { SaleResult } from "../../server/sale-actions";
import { Button, ButtonLink, ButtonRow } from "../button";
import { cardHref } from "../card-href";
import { purchaseHref } from "../purchases/hrefs";
import { ProfitBox } from "./profit-box";
import { SaleForm } from "./sale-form";

type RecordSaleProps = {
  printingId: string;
  /** What can be sold, oldest first. */
  owned: CopiesFrom[];
  send: (form: FormData) => Promise<SaleResult>;
};

const focusOnce = (element: HTMLElement | null) => element?.focus();

/** The form for a new sale, and what it made once it's saved. */
export const RecordSale = ({ printingId, owned, send }: RecordSaleProps) => {
  const [saved, setSaved] = useState<SaleProfit>();
  const backToCard = (
    <ButtonLink
      href={cardHref(printingId)}
      variant={saved ? "primary" : "secondary"}
    >
      Back to the card
    </ButtonLink>
  );

  if (saved) {
    return (
      <div className="grid animate-rise gap-5">
        <p
          tabIndex={-1}
          ref={focusOnce}
          className="text-[19px] font-bold outline-none"
        >
          Sale saved.
        </p>
        <ProfitBox profit={saved} />
        <ButtonRow>
          {backToCard}
          {owned.length > 0 && (
            <Button variant="secondary" onClick={() => setSaved(undefined)}>
              Record another
            </Button>
          )}
        </ButtonRow>
      </div>
    );
  }

  if (owned.length === 0) {
    return (
      <div className="grid gap-5">
        <p>You don’t own a copy to sell. If you did, add its Purchase first.</p>
        <ButtonRow>
          <ButtonLink href={purchaseHref(printingId)}>
            Add a Purchase
          </ButtonLink>
          {backToCard}
        </ButtonRow>
      </div>
    );
  }

  return (
    <SaleForm
      printingId={printingId}
      owned={owned}
      send={send}
      onSaved={setSaved}
    />
  );
};
