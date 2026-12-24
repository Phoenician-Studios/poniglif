import type { Purchase } from "@poniglif/db";
import type { z } from "zod";
import { type Collector, getCollector } from "./app-auth";
import { errorsIn } from "./purchase-rules";

/** One collector's data must never be kept by anything in between. */
const PRIVATE = { headers: { "cache-control": "private, no-store" } };

export const answer = (body: object, status = 200) =>
  Response.json(body, { ...PRIVATE, status });

export const refuse = (
  status: number,
  error: string,
  fields?: Record<string, string>,
) => answer({ error, fields }, status);

export const purchaseNotFound = () => refuse(404, "Purchase not found.");

/** What the API shows of a purchase. */
export const toPurchaseJson = ({
  id,
  printingId,
  quantity,
  remainingQuantity,
  costCents,
  purchasedOn,
  condition,
}: Purchase) => ({
  id,
  printingId,
  quantity,
  remainingQuantity,
  costCents,
  purchasedOn,
  condition,
});

/** Runs a route for the signed-in collector, and answers 401 to others. */
export const forCollector = async (
  run: (collector: Collector) => Promise<Response>,
): Promise<Response> => {
  const collector = await getCollector();
  return collector ? run(collector) : refuse(401, "Sign in first.");
};

type Body<Data> =
  { data: Data; refusal?: undefined } | { data?: undefined; refusal: Response };

/**
 * Takes only JSON. Browsers ask before they let another site send that, so it
 * also stops forms on other sites.
 */
export const readBody = async <Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
): Promise<Body<z.output<Schema>>> => {
  const type = request.headers.get("content-type")?.split(";")[0]?.trim();
  if (type !== "application/json") {
    return { refusal: refuse(415, "Send JSON.") };
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { refusal: refuse(400, "The JSON can’t be read.") };
  }

  const { success, data, error } = schema.safeParse(body);
  return success
    ? { data }
    : {
        refusal: refuse(400, "Some fields need a change.", errorsIn(error)),
      };
};
