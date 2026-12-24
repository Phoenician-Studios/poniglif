import { formatDate } from "@poniglif/core";
import {
  answer,
  forCollector,
  purchaseNotFound,
  readBody,
  refuse,
  toPurchaseJson,
} from "../../../../../server/purchase-api";
import {
  changedPurchase,
  errorsFromSales,
} from "../../../../../server/purchase-rules";

type Context = RouteContext<"/api/v1/purchases/[purchaseId]">;

export const GET = async (_: Request, { params }: Context): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const purchase = await collection.findPurchase((await params).purchaseId);
    return purchase ? answer(toPurchaseJson(purchase)) : purchaseNotFound();
  });

/** Replaces every detail, so send all of them. */
export const PUT = async (
  request: Request,
  { params }: Context,
): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { data, refusal } = await readBody(request, changedPurchase);
    if (refusal) return refusal;

    const { purchaseId } = await params;
    const change = await collection.changePurchase(purchaseId, data);
    switch (change.outcome) {
      case "changed":
        return answer(toPurchaseJson(change.purchase));
      case "missing":
        return purchaseNotFound();
      default:
        return refuse(
          409,
          "Copies of this Purchase are already sold.",
          errorsFromSales(change),
        );
    }
  });

export const DELETE = async (
  _: Request,
  { params }: Context,
): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const deletion = await collection.deletePurchase((await params).purchaseId);
    switch (deletion.outcome) {
      case "deleted":
        return new Response(null, { status: 204 });
      case "missing":
        return purchaseNotFound();
      case "has-sales":
        return refuse(
          409,
          `Remove the sale from ${formatDate(deletion.firstSoldOn)} first.`,
        );
    }
  });
