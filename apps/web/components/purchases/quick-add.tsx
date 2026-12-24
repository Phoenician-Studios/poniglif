"use client";

import type { CatalogPrinting } from "@poniglif/db";
import { useId, useState } from "react";
import type { PurchaseResult } from "../../server/purchase-actions";
import { Field } from "../account/fields";
import { TextLink } from "../account/text-link";
import { useIsReady } from "../account/use-is-ready";
import { Button } from "../button";
import { CardAdded } from "./card-added";
import { CopiesStepper } from "./copies-stepper";
import { FormProblem } from "./form-problem";
import { purchaseHref } from "./hrefs";
import { Modal } from "./modal";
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
  const titleId = useId();
  const { result, errors, isSending, onSubmit } = usePurchaseForm(send);

  if (result?.outcome === "added") {
    return (
      <CardAdded printing={printing} copies={result.copies} onClose={onClose} />
    );
  }

  return (
    <Modal
      labelledBy={titleId}
      onClose={onClose}
      className="mx-auto mt-auto mb-0 w-full max-w-155 animate-sheet rounded-t-[30px] bg-surface md:rounded-t-[38px]"
    >
      <form
        noValidate
        method="post"
        onSubmit={onSubmit}
        className="grid gap-5 px-5 pt-6.5 pb-7 md:px-9 md:pt-7.5 md:pb-9"
      >
        <div className="pr-14">
          <h2 id={titleId} className="display text-[26px] md:text-[32px]">
            Add a Purchase
          </h2>
          <p className="mt-1 text-ink-muted">
            {printing.name}, {printing.cardNumber}, {printing.variant}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-5.5 right-5.5 grid size-12 place-items-center rounded-full bg-panel transition-transform duration-350 ease-spring hover:rotate-90"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-5.5 stroke-ink stroke-[3.4]"
          >
            <path d="M5 5l14 14M19 5L5 19" strokeLinecap="round" />
          </svg>
        </button>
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
    </Modal>
  );
};
