"use client";

import type { CatalogPrinting } from "@poniglif/db";
import { useState } from "react";
import type { PurchaseResult } from "../../server/purchase-actions";
import { Field } from "../account/fields";
import { TextLink } from "../account/text-link";
import { useIsReady } from "../account/use-is-ready";
import { Button } from "../button";
import { Sheet } from "../sheet";
import { CardAdded } from "./card-added";
import { CopiesStepper } from "./copies-stepper";
import { FormProblem } from "./form-problem";
import { purchaseHref } from "./hrefs";
import { usePurchaseForm } from "./use-purchase-form";

type QuickAddProps = {
  printing: CatalogPrinting;
  send: (form: FormData) => Promise<PurchaseResult>;
};

/** The button on a card's page, and the short form it opens. */
export const QuickAdd = ({ printing, send }: QuickAddProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const isReady = useIsReady();

  return (
    <>
      <Button onClick={() => setIsOpen(true)} disabled={!isReady}>
        Add a Purchase
      </Button>
      {isOpen && (
        <QuickAddSheet
          printing={printing}
          send={send}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
};

type QuickAddSheetProps = QuickAddProps & {
  onClose: () => void;
};

const QuickAddSheet = ({ printing, send, onClose }: QuickAddSheetProps) => {
  const { result, errors, isSending, onSubmit } = usePurchaseForm(send);

  if (result?.outcome === "added") {
    return (
      <CardAdded printing={printing} copies={result.copies} onClose={onClose} />
    );
  }

  return (
    <Sheet
      title="Add a Purchase"
      text={`${printing.name}, ${printing.cardNumber}, ${printing.variant}`}
      onClose={onClose}
    >
      <form noValidate method="post" onSubmit={onSubmit} className="grid gap-5">
        <FormProblem outcome={result?.outcome} />
        <div className="grid grid-cols-2 items-start gap-3.5 md:gap-4.5">
          <CopiesStepper />
          <Field
            label="Cost per copy, in $"
            name="costCents"
            inputMode="decimal"
            autoComplete="off"
            error={errors.costCents}
          />
        </div>
        <div className="grid">
          <Button type="submit" disabled={isSending}>
            {isSending ? "Adding…" : "Add to my collection"}
          </Button>
        </div>
        <div className="grid justify-items-center">
          <TextLink href={purchaseHref(printing.id)}>
            Add a date or condition
          </TextLink>
        </div>
      </form>
    </Sheet>
  );
};
