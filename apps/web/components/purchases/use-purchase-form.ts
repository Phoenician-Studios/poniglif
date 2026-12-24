"use client";

import { unstable_rethrow } from "next/navigation";
import { type SubmitEvent, useState, useTransition } from "react";
import type { PurchaseResult } from "../../server/purchase-actions";
import type { PurchaseErrors } from "../../server/purchase-rules";

/** From the top of the form to the bottom. */
const FIELDS = ["quantity", "purchasedOn", "costCents", "condition"] as const;

const NO_ERRORS: PurchaseErrors = {};

/** The date where the collector is, such as "2026-12-24". */
export const localDay = (time: Date) => {
  const part = (value: number) => String(value).padStart(2, "0");
  return `${time.getFullYear()}-${part(time.getMonth() + 1)}-${part(time.getDate())}`;
};

export const localToday = () => localDay(new Date());

/**
 * Sends a purchase to the server, which checks it. What someone typed stays in
 * the form, and the first field with a problem gets the focus.
 */
export const usePurchaseForm = (
  send: (form: FormData) => Promise<PurchaseResult>,
) => {
  const [result, setResult] = useState<
    PurchaseResult | { outcome: "failed" }
  >();
  const [isSending, startSending] = useTransition();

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
        if (answer.outcome !== "invalid") return;
        const wrong = FIELDS.find((name) => answer.errors[name]);
        form.querySelector<HTMLElement>(`[name=${wrong}]`)?.focus();
      } catch (error) {
        unstable_rethrow(error); // Going to another page, such as sign in.
        setResult({ outcome: "failed" });
      }
    });
  };

  return {
    result,
    errors: result?.outcome === "invalid" ? result.errors : NO_ERRORS,
    isSending,
    onSubmit,
    forget: () => setResult(undefined),
  };
};
