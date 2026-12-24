import { findPrinting } from "@poniglif/db";
import { getDb } from "../../../../server/db";
import { refuseCopies, toDisposalJson } from "../../../../server/disposal-json";
import {
  answer,
  forCollector,
  readBody,
  refuse,
} from "../../../../server/purchase-api";
import { newSale } from "../../../../server/sale-rules";

/** GET /api/v1/disposals?printingId=tobin-regular, or all of them without it */
export const GET = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const printingId = new URL(request.url).searchParams.get("printingId");
    const disposals = printingId
      ? await collection.listDisposalsOf(printingId)
      : await collection.listDisposals();
    return answer({ disposals: disposals.map(toDisposalJson) });
  });

/** POST /api/v1/disposals */
export const POST = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { data, refusal } = await readBody(request, newSale);
    if (refusal) return refusal;
    if (!(await findPrinting(getDb(), data.printingId))) {
      return refuse(404, "Card not found.");
    }

    const result = await collection.addDisposal(data);
    return result.outcome === "saved"
      ? answer(toDisposalJson(result.disposal), 201)
      : refuseCopies(result, data.quantity);
  });
