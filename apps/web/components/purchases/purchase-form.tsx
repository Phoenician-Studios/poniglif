"use client";

import type { CatalogPrinting, PurchaseDetails } from "@poniglif/db";
import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { PurchaseResult } from "../../server/purchase-actions";
import { Field } from "../account/fields";
import { useIsReady } from "../account/use-is-ready";
import { Button, ButtonLink, ButtonRow } from "../button";
import { cardHref } from "../card-href";
import { CardAdded } from "./card-added";
import { ConditionField } from "./condition-field";
import { CostField } from "./cost-field";
import { FormProblem } from "./form-problem";
import { Toast } from "./toast";
import { localToday, usePurchaseForm } from "./use-purchase-form";

const never = () => () => {};

type PurchaseFormProps = {
  printing: CatalogPrinting;
  /** The purchase to change. Leave it out to add one. */
  purchase?: PurchaseDetails;
  send: (form: FormData) => Promise<PurchaseResult>;
};

/** Every detail of one purchase, to add it or change it. */
export const PurchaseForm = ({
  printing,
  purchase,
  send,
}: PurchaseFormProps) => {
  const router = useRouter();
  const isReady = useIsReady();
  // The server can't know which day it is for the collector.
  const today = useSyncExternalStore(never, localToday, () => undefined);
  const { result, errors, isSending, onSubmit } = usePurchaseForm(send);
  const submitText = purchase ? "Save changes" : "Save Purchase";

  return (
    <form noValidate method="post" onSubmit={onSubmit} className="grid gap-5">
      <FormProblem outcome={result?.outcome} />
      <div className="grid grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] items-start gap-3 md:gap-4">
        <Field
          label="Copies"
          name="quantity"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          defaultValue={purchase?.quantity ?? 1}
          error={errors.quantity}
        />
        <Field
          key={today} // Starts over once the collector's own date is known.
          label="Date"
          name="purchasedOn"
          type="date"
          max={today}
          defaultValue={purchase?.purchasedOn ?? today}
          error={errors.purchasedOn}
        />
      </div>
      <CostField costCents={purchase?.costCents} error={errors.costCents} />
      <ConditionField condition={purchase?.condition} />
      <ButtonRow>
        <Button type="submit" disabled={!isReady || isSending}>
          {isSending ? "Saving…" : submitText}
        </Button>
        <ButtonLink variant="secondary" href={cardHref(printing.id)}>
          Cancel
        </ButtonLink>
      </ButtonRow>
      <Toast>{result?.outcome === "saved" && "Changes saved."}</Toast>
      {result?.outcome === "added" && (
        <CardAdded
          printing={printing}
          copies={result.copies}
          onClose={() => router.push(cardHref(printing.id))}
        />
      )}
    </form>
  );
};
