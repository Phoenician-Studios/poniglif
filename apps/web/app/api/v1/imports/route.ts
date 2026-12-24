import { hasPrintings } from "@poniglif/db";
import { getDb } from "../../../../server/db";
import { newImport } from "../../../../server/import-rules";
import {
  answer,
  forCollector,
  readBody,
  refuse,
} from "../../../../server/purchase-api";

/** POST /api/v1/imports saves the rows a collector checked, all or none. */
export const POST = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { data, refusal } = await readBody(request, newImport);
    if (refusal) return refusal;
    const printingIds = data.purchases.map(({ printingId }) => printingId);
    if (!(await hasPrintings(getDb(), printingIds))) {
      return refuse(404, "Card not found.");
    }

    const result = await collection.importPurchases(data);
    return result.outcome === "imported"
      ? answer({ purchaseIds: result.purchaseIds }, 201)
      : answer(
          {
            error: "You imported this file before.",
            importedAt: result.importedAt.toISOString(),
          },
          409,
        );
  });
