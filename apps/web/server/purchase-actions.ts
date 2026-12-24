"use server";

import { findPrinting } from "@poniglif/db";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { purchaseHref } from "../components/purchases/hrefs";
import { requireCollector } from "./app-auth";
import { getDb } from "./db";
import {
  type PurchaseErrors,
  errorsFromSales,
  readPurchaseForm,
} from "./purchase-rules";

/*
 * What the purchase forms do. Anyone can call these with anything, like an API
 * route, so each one checks who is signed in and what it was sent.
 */

export type PurchaseResult =
  | { outcome: "added"; copies: number }
  | { outcome: "saved" }
  | { outcome: "invalid"; errors: PurchaseErrors }
  | { outcome: "missing" };

export const addPurchase = async (
  printingId: string,
  form: FormData,
): Promise<PurchaseResult> => {
  const { collection } = await requireCollector(
    purchaseHref(String(printingId)),
  );
  const { details, errors } = readPurchaseForm(form);
  if (errors) return { outcome: "invalid", errors };

  const printing = await findPrinting(getDb(), String(printingId));
  if (!printing) notFound();

  const { quantity } = await collection.addPurchase({
    ...details,
    printingId: printing.id,
  });
  refresh();
  return { outcome: "added", copies: quantity };
};

export const changePurchase = async (
  printingId: string,
  purchaseId: string,
  form: FormData,
): Promise<PurchaseResult> => {
  const { collection } = await requireCollector(
    purchaseHref(String(printingId), String(purchaseId)),
  );
  const { details, errors } = readPurchaseForm(form);
  if (errors) return { outcome: "invalid", errors };

  const change = await collection.changePurchase(String(purchaseId), details);
  switch (change.outcome) {
    case "changed":
      refresh();
      return { outcome: "saved" };
    case "missing":
      return { outcome: "missing" };
    default:
      return { outcome: "invalid", errors: errorsFromSales(change) };
  }
};

export type RemovalResult =
  { outcome: "removed" } | { outcome: "has-sales"; firstSoldOn: string };

/** A purchase that's already gone counts as removed. */
export const removePurchase = async (
  printingId: string,
  purchaseId: string,
): Promise<RemovalResult> => {
  const { collection } = await requireCollector(
    purchaseHref(String(printingId), String(purchaseId)),
  );
  const deletion = await collection.deletePurchase(String(purchaseId));
  if (deletion.outcome === "has-sales") return deletion;

  refresh();
  return { outcome: "removed" };
};
