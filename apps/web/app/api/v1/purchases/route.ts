import { findPrinting } from "@poniglif/db";
import { getDb } from "../../../../server/db";
import {
  answer,
  forCollector,
  readBody,
  refuse,
  toPurchaseJson,
} from "../../../../server/purchase-api";
import { newPurchase } from "../../../../server/purchase-rules";

/** GET /api/v1/purchases?printingId=tobin-regular, or all of them without it */
export const GET = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const printingId = new URL(request.url).searchParams.get("printingId");
    const purchases = printingId
      ? await collection.listPurchasesOf(printingId)
      : await collection.listPurchases();
    return answer({ purchases: purchases.map(toPurchaseJson) });
  });

/** POST /api/v1/purchases */
export const POST = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { data, refusal } = await readBody(request, newPurchase);
    if (refusal) return refusal;
    if (!(await findPrinting(getDb(), data.printingId))) {
      return refuse(404, "Card not found.");
    }

    return answer(toPurchaseJson(await collection.addPurchase(data)), 201);
  });
