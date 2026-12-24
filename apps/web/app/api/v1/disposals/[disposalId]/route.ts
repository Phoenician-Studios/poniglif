import {
  disposalNotFound,
  refuseCopies,
  toDisposalJson,
} from "../../../../../server/disposal-json";
import {
  answer,
  forCollector,
  readBody,
} from "../../../../../server/purchase-api";
import { changedSale } from "../../../../../server/sale-rules";

type Context = RouteContext<"/api/v1/disposals/[disposalId]">;

export const GET = async (_: Request, { params }: Context): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const disposal = await collection.findDisposal((await params).disposalId);
    return disposal ? answer(toDisposalJson(disposal)) : disposalNotFound();
  });

/** Replaces every detail, so send all of them. */
export const PUT = async (
  request: Request,
  { params }: Context,
): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { data, refusal } = await readBody(request, changedSale);
    if (refusal) return refusal;

    const { disposalId } = await params;
    const result = await collection.changeDisposal(disposalId, data);
    switch (result.outcome) {
      case "saved":
        return answer(toDisposalJson(result.disposal));
      case "missing":
        return disposalNotFound();
      default:
        return refuseCopies(result, data.quantity, true);
    }
  });

/** Its copies go back into the collection. */
export const DELETE = async (
  _: Request,
  { params }: Context,
): Promise<Response> =>
  forCollector(async ({ collection }) =>
    (await collection.deleteDisposal((await params).disposalId))
      ? new Response(null, { status: 204 })
      : disposalNotFound(),
  );
