import { COLLECTION_SORTS } from "@poniglif/core";
import {
  HOLDINGS_PER_PAGE,
  type HoldingDetails,
  getCollectionDetails,
} from "../../../../server/collection-details";
import { parsePage } from "../../../../server/page-number";
import { answer, forCollector, refuse } from "../../../../server/purchase-api";

const toHoldingJson = ({
  printing,
  copies,
  costCents,
  priceCents,
  isLowData,
  valueCents,
  gainCents,
  addedAt,
}: HoldingDetails) => ({
  printing,
  copies,
  costCents,
  priceCents,
  isLowData,
  valueCents,
  gainCents,
  addedAt,
});

/** GET /api/v1/collection?sort=name&page=1 */
export const GET = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { searchParams } = new URL(request.url);
    const asked = searchParams.get("sort") ?? "value";
    const sort = COLLECTION_SORTS.find((name) => name === asked);
    if (!sort) {
      return refuse(400, `sort must be one of ${COLLECTION_SORTS.join(", ")}.`);
    }
    const page = parsePage(searchParams.get("page") ?? "1");
    if (!page) {
      return refuse(400, "page must be a whole number, starting at 1.");
    }

    const { holdings, copies, valueCents, unrealized, realized } =
      await getCollectionDetails(collection, sort);
    const start = (page - 1) * HOLDINGS_PER_PAGE;
    return answer({
      holdings: holdings
        .slice(start, start + HOLDINGS_PER_PAGE)
        .map(toHoldingJson),
      total: holdings.length,
      copies,
      valueCents,
      unrealized,
      realized,
      page,
      pageSize: HOLDINGS_PER_PAGE,
    });
  });
