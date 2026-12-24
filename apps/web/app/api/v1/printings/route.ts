import { PRINTINGS_PER_PAGE, searchPrintings } from "@poniglif/db";
import { getDb } from "../../../../server/db";
import { parsePage } from "../../../../server/page-number";

export const dynamic = "force-dynamic";

/** GET /api/v1/printings?q=mira&page=1 */
export const GET = async (request: Request): Promise<Response> => {
  const { searchParams } = new URL(request.url);
  const page = parsePage(searchParams.get("page") ?? "1");
  if (!page) {
    return Response.json(
      { error: "page must be a whole number, starting at 1." },
      { status: 400 },
    );
  }

  const query = searchParams.get("q") ?? "";
  const result = await searchPrintings(getDb(), { query, page });
  return Response.json({ ...result, page, pageSize: PRINTINGS_PER_PAGE });
};
