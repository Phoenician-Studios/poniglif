import { getDb } from "../../../../../server/db";
import { getPrintingDetails } from "../../../../../server/printing-details";

export const dynamic = "force-dynamic";

/** GET /api/v1/printings/tobin-regular */
export const GET = async (
  _request: Request,
  { params }: RouteContext<"/api/v1/printings/[printingId]">,
): Promise<Response> => {
  const { printingId } = await params;
  const details = await getPrintingDetails(getDb(), printingId);
  if (!details) {
    return Response.json(
      { error: "There is no printing with this id." },
      { status: 404 },
    );
  }
  return Response.json(details);
};
