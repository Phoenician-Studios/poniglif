"use server";

import { type SaleProfit, saleProfitOf } from "@poniglif/core";
import { refresh } from "next/cache";
import { saleHref } from "../components/sales/href";
import { requireCollector } from "./app-auth";
import { type SaleErrors, errorsFromCopies, readSaleForm } from "./sale-rules";

/*
 * What the sale forms do. Anyone can call these with anything, like an API
 * route, so each one checks who is signed in and what it was sent.
 */

export type SaleResult =
  | { outcome: "saved"; profit: SaleProfit }
  | { outcome: "invalid"; errors: SaleErrors }
  | { outcome: "missing" };

export const recordSale = async (
  printingId: string,
  form: FormData,
): Promise<SaleResult> => {
  const { collection } = await requireCollector(saleHref(String(printingId)));
  const { details, errors } = readSaleForm(form);
  if (errors) return { outcome: "invalid", errors };

  const result = await collection.addDisposal({
    ...details,
    printingId: String(printingId),
  });
  if (result.outcome !== "saved") {
    return {
      outcome: "invalid",
      errors: errorsFromCopies(result, details.quantity),
    };
  }
  refresh();
  return { outcome: "saved", profit: saleProfitOf(result.disposal) };
};

export const changeSale = async (
  printingId: string,
  saleId: string,
  form: FormData,
): Promise<SaleResult> => {
  const { collection } = await requireCollector(
    saleHref(String(printingId), String(saleId)),
  );
  const { details, errors } = readSaleForm(form);
  if (errors) return { outcome: "invalid", errors };

  const result = await collection.changeDisposal(String(saleId), details);
  switch (result.outcome) {
    case "saved":
      refresh();
      return { outcome: "saved", profit: saleProfitOf(result.disposal) };
    case "missing":
      return { outcome: "missing" };
    default:
      return {
        outcome: "invalid",
        errors: errorsFromCopies(result, details.quantity, true),
      };
  }
};

/** A sale that's already gone counts as removed. */
export const removeSale = async (
  printingId: string,
  saleId: string,
): Promise<void> => {
  const { collection } = await requireCollector(
    saleHref(String(printingId), String(saleId)),
  );
  await collection.deleteDisposal(String(saleId));
  refresh();
};
