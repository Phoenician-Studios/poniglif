import { type Database, reserveRequest } from "@poniglif/db";
import {
  BudgetError,
  COMPSAPI,
  COMPSAPI_PLANS,
  type ReferencePriceSource,
  type SalesSource,
  TCGPRICEAPI,
  TCGPRICEAPI_PLANS,
  createAskProvider,
  createCompsApiSales,
  createSamplePrices,
  createSampleSales,
  createTcgPriceApiPrices,
} from "@poniglif/providers";
import { z } from "zod";

/** Where the daily sales come from, and how much we may ask for. */
export type SalesSetup = {
  sales: SalesSource;
  /** Empty when there's no limit. */
  salesRequestsPerMonth: number | null;
  /** Its printings are the ones that sales are gathered for. */
  prices: ReferencePriceSource;
  pricesPerDay: number;
};

const planOf = <Plan extends string>(plans: Record<Plan, unknown>) =>
  z.enum(Object.keys(plans) as [Plan, ...Plan[]]).default("free" as Plan);

const settingsSchema = z.discriminatedUnion("SALES_SOURCE", [
  z.object({ SALES_SOURCE: z.literal("sample") }),
  z.object({
    SALES_SOURCE: z.literal("compsapi"),
    COMPSAPI_PLAN: planOf(COMPSAPI_PLANS),
    COMPSAPI_KEY: z.string().min(1),
    TCGPRICEAPI_PLAN: planOf(TCGPRICEAPI_PLANS),
    TCGPRICEAPI_KEY: z.string().min(1),
  }),
]);

/** A setting is missing or wrong. The message never holds its value. */
export class SettingsError extends Error {
  override name = "SettingsError";
}

const readSettings = (env: object) => {
  const settings = settingsSchema.safeParse({ SALES_SOURCE: "sample", ...env });
  if (!settings.success) {
    const names = settings.error.issues.map(({ path }) => path.join("."));
    throw new SettingsError(`Check these settings: ${names.join(", ")}`);
  }
  return settings.data;
};

/** Everything `SALES_SOURCE` and the other settings ask for. */
export const createSalesSetup = (
  env: object,
  db: Database,
  month: string,
): SalesSetup => {
  const settings = readSettings(env);
  if (settings.SALES_SOURCE === "sample") {
    return {
      sales: createSampleSales(),
      salesRequestsPerMonth: null,
      prices: createSamplePrices(),
      pricesPerDay: 600,
    };
  }

  const askWithin = (
    { provider, baseUrl }: { provider: string; baseUrl: string },
    apiKey: string,
    limit: number,
  ) =>
    createAskProvider({
      provider,
      baseUrl,
      apiKey,
      beforeRequest: async () => {
        if (!(await reserveRequest(db, { provider, month, limit }))) {
          throw new BudgetError(`${provider} was asked enough this month`);
        }
      },
    });
  const salesPlan = COMPSAPI_PLANS[settings.COMPSAPI_PLAN];
  const pricesPlan = TCGPRICEAPI_PLANS[settings.TCGPRICEAPI_PLAN];
  return {
    sales: createCompsApiSales(
      askWithin(COMPSAPI, settings.COMPSAPI_KEY, salesPlan.requestsPerMonth),
    ),
    salesRequestsPerMonth: salesPlan.requestsPerMonth,
    prices: createTcgPriceApiPrices(
      askWithin(
        TCGPRICEAPI,
        settings.TCGPRICEAPI_KEY,
        pricesPlan.requestsPerMonth,
      ),
      pricesPlan.printingsPerRequest,
    ),
    pricesPerDay: pricesPlan.pricesPerDay,
  };
};
