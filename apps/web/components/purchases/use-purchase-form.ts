"use client";

import { unstable_rethrow } from "next/navigation";
import { type SubmitEvent, useState, useTransition } from "react";
import type { PurchaseResult } from "../../server/purchase-actions";

/** The date where the collector is, such as "2026-12-24". */
export const localDay = (time: Date) => {
  const part = (value: number) => String(value).padStart(2, "0");
  return `${time.getFullYear()}-${part(time.getMonth() + 1)}-${part(time.getDate())}`;
};

export const localToday = () => localDay(new Date());

type Refused<Field extends string> = {
  outcome: "invalid";
  errors: Partial<Record<Field, string>>;
};

/**
 * Sends a form to the server, which checks it. What someone typed stays in the
 * form, and the first field with a problem gets the focus.
 */
export const useCheckedForm = <
  Field extends string,
  Result extends { outcome: string },
>(
  send: (form: FormData) => Promise<Result | Refused<Field>>,
  /** Their names, from the top of the form to the bottom. */
  fields: readonly Field[],
) => {
  const [result, setResult] = useState<
    Result | Refused<Field> | { outcome: "failed" }
  >();
  const [isSending, startSending] = useTransition();
  const errorsOf = (
    answer: typeof result,
  ): Refused<Field>["errors"] | undefined =>
    answer && "errors" in answer
      ? (answer as Refused<Field>).errors
      : undefined;

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSending) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    data.set("today", localToday());

    startSending(async () => {
      try {
        const answer = await send(data);
        setResult(answer);
        const errors = errorsOf(answer);
        const wrong = errors && fields.find((name) => errors[name]);
        if (!wrong) return;
        form.querySelector<HTMLElement>(`[name=${wrong}]`)?.focus();
      } catch (error) {
        unstable_rethrow(error); // Going to another page, such as sign in.
        setResult({ outcome: "failed" });
      }
    });
  };

  const errors: Refused<Field>["errors"] = errorsOf(result) ?? {};

  return {
    result,
    errors,
    isSending,
    onSubmit,
    forget: () => setResult(undefined),
  };
};

const PURCHASE_FIELDS = [
  "quantity",
  "purchasedOn",
  "costCents",
  "condition",
] as const;

export const usePurchaseForm = (
  send: (form: FormData) => Promise<PurchaseResult>,
) => useCheckedForm(send, PURCHASE_FIELDS);
