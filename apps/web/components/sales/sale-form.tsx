"use client";

import {
  type SaleProfit,
  copiesFirstSold,
  formatDate,
  parseUsd,
  resellCopies,
  saleProfitOf,
  sellCopies,
} from "@poniglif/core";
import type { CopiesFrom, DisposalWithCopies } from "@poniglif/db";
import { useState, useSyncExternalStore } from "react";
import type { SaleResult } from "../../server/sale-actions";
import { Field } from "../account/fields";
import { useIsReady } from "../account/use-is-ready";
import { Button, ButtonLink, ButtonRow } from "../button";
import { cardHref } from "../card-href";
import { Choice } from "../purchases/choice";
import { FormProblem } from "../purchases/form-problem";
import { Toast } from "../purchases/toast";
import { localToday, useCheckedForm } from "../purchases/use-purchase-form";
import { purchaseTitle } from "../purchases/wording";
import { ProfitBox } from "./profit-box";

const FIELDS = [
  "quantity",
  "soldOn",
  "firstPurchaseId",
  "priceCents",
  "feeCents",
] as const;

const never = () => () => {};

const dollars = (cents: number | undefined) =>
  cents === undefined ? "" : (cents / 100).toFixed(2);

type SaleFormProps = {
  printingId: string;
  /** What can be sold, oldest first. Includes the copies in `sale`. */
  owned: CopiesFrom[];
  /** The sale to change. Leave it out to record one. */
  sale?: DisposalWithCopies;
  send: (form: FormData) => Promise<SaleResult>;
  /** Without it, the form says that the changes are saved. */
  onSaved?: (profit: SaleProfit) => void;
};

/** Every detail of one sale, with the profit it makes. */
export const SaleForm = ({
  printingId,
  owned,
  sale,
  send,
  onSaved,
}: SaleFormProps) => {
  const isReady = useIsReady();
  // The server can't know which day it is for the collector.
  const today = useSyncExternalStore(never, localToday, () => undefined);
  const { result, errors, isSending, onSubmit } = useCheckedForm(
    async (form: FormData) => {
      if (!newPickId) form.delete("firstPurchaseId");
      const answer = await send(form);
      if (answer.outcome === "saved") onSaved?.(answer.profit);
      return answer;
    },
    FIELDS,
  );
  const [quantity, setQuantity] = useState(String(sale?.quantity ?? 1));
  const [price, setPrice] = useState(dollars(sale?.priceCents));
  const [fees, setFees] = useState(dollars(sale?.feeCents));
  const [pickedId, setPickedId] = useState<string>();
  const ownedQuantity = owned.reduce((sum, copies) => sum + copies.quantity, 0);
  // Copies can be gone after the page updates, so a pick may not count.
  const isOwned = (id: string | undefined) =>
    owned.some(({ purchaseId }) => purchaseId === id);
  const usualId = sale && copiesFirstSold(owned, sale.copies);
  const firstId = [pickedId, usualId].find(isOwned) ?? owned[0]?.purchaseId;
  // Without a new pick, a sale keeps its copies, whatever was bought since.
  const newPickId = firstId === usualId ? undefined : firstId;

  const profitNow = () => {
    const copiesSold = /^\d+$/.test(quantity.trim()) ? Number(quantity) : 0;
    const priceCents = parseUsd(price);
    const feeCents = parseUsd(fees);
    if (copiesSold < 1 || priceCents === undefined || feeCents === undefined) {
      return undefined;
    }
    const copies = sale
      ? resellCopies(owned, sale.copies, copiesSold, newPickId)
      : sellCopies(owned, copiesSold, firstId);
    return (
      copies &&
      saleProfitOf({ quantity: copiesSold, priceCents, feeCents, copies })
    );
  };

  return (
    <form noValidate method="post" onSubmit={onSubmit} className="grid gap-5">
      <FormProblem outcome={result?.outcome} subject="sale" />
      <div className="grid grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] items-start gap-3 md:gap-4">
        <Field
          label="Copies sold"
          name="quantity"
          type="number"
          min={1}
          max={ownedQuantity}
          step={1}
          inputMode="numeric"
          hint={`You ${sale ? "had" : "own"} ${ownedQuantity.toLocaleString("en-US")}.`}
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          error={errors.quantity}
        />
        <Field
          key={today} // Starts over once the collector's own date is known.
          label="Date sold"
          name="soldOn"
          type="date"
          max={today}
          defaultValue={sale?.soldOn ?? today}
          error={errors.soldOn}
        />
      </div>
      <fieldset className="grid min-w-0 gap-2.25">
        <legend className="mb-2.25 font-bold">Which copy sold first?</legend>
        {owned.map(
          ({ purchaseId, quantity, costCents, purchasedOn }, index) => (
            <Choice
              key={purchaseId}
              name="firstPurchaseId"
              value={purchaseId}
              checked={purchaseId === firstId}
              onChange={() => setPickedId(purchaseId)}
            >
              {index === 0 ? "Oldest: bought" : "Bought"}{" "}
              {formatDate(purchasedOn)}
              <span className="block text-[15px] font-normal text-ink-muted">
                {purchaseTitle({ quantity, costCents })}
              </span>
            </Choice>
          ),
        )}
        {errors.firstPurchaseId && (
          <p role="alert" className="text-[15px] font-bold text-danger">
            {errors.firstPurchaseId}
          </p>
        )}
      </fieldset>
      <div className="grid grid-cols-2 items-start gap-3 md:gap-4">
        <Field
          label="Price per copy, $"
          name="priceCents"
          inputMode="decimal"
          autoComplete="off"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          error={errors.priceCents}
        />
        <Field
          label="Total fees, $"
          name="feeCents"
          inputMode="decimal"
          autoComplete="off"
          value={fees}
          onChange={(event) => setFees(event.target.value)}
          error={errors.feeCents}
        />
      </div>
      <ProfitBox profit={profitNow()} />
      <ButtonRow>
        <Button type="submit" disabled={!isReady || isSending}>
          {isSending ? "Saving…" : sale ? "Save changes" : "Save sale"}
        </Button>
        <ButtonLink variant="secondary" href={cardHref(printingId)}>
          Cancel
        </ButtonLink>
      </ButtonRow>
      <Toast>{result?.outcome === "saved" && "Changes saved."}</Toast>
    </form>
  );
};
