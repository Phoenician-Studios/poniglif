import { reserveRequest } from "@poniglif/db";
import {
  type CatalogSource,
  ProviderLimitError,
  TCGPRICEAPI,
  TCGPRICEAPI_PLANS,
  type TcgPriceApiPlan,
  createAskProvider,
  createTcgPriceApiCatalog,
  madeUpCatalog,
} from "@poniglif/providers";
import type { JobTools, JobsEnv } from "./job";
import { SettingsError } from "./settings-error";

const readCount = (env: JobsEnv, name: keyof JobsEnv): number => {
  const value = Number(env[name]);
  if (!Number.isInteger(value) || value < 1) {
    throw new SettingsError(`${name} must be a whole number above 0.`);
  }
  return value;
};

const isPlan = (plan: string): plan is TcgPriceApiPlan =>
  Object.hasOwn(TCGPRICEAPI_PLANS, plan);

/** Seconds until 00:00 UTC on the 1st, when a month's limit starts again. */
const secondsLeftInMonth = (now: Date): number =>
  Math.ceil(
    (Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1) - now.getTime()) /
      1000,
  );

const createTcgPriceApi = ({ env, db }: JobTools): CatalogSource => {
  const apiKey = env.TCGPRICEAPI_KEY;
  if (!apiKey) throw new SettingsError("TCGPRICEAPI_KEY is missing.");
  const plan = env.TCGPRICEAPI_PLAN ?? "free";
  if (!isPlan(plan)) throw new SettingsError("Check TCGPRICEAPI_PLAN.");
  const limit = TCGPRICEAPI_PLANS[plan].requestsPerMonth;
  const { provider } = TCGPRICEAPI;

  return createTcgPriceApiCatalog(
    createAskProvider({
      ...TCGPRICEAPI,
      apiKey,
      beforeRequest: async () => {
        const now = new Date();
        const month = now.toISOString().slice(0, 7);
        if (!(await reserveRequest(db, { provider, month, limit }))) {
          throw new ProviderLimitError(
            `${provider} is at our limit for the month`,
            secondsLeftInMonth(now),
          );
        }
      },
    }),
  );
};

/** The card source that CATALOG_SOURCE names. */
export const getCatalogSource = (tools: JobTools): CatalogSource => {
  switch (tools.env.CATALOG_SOURCE) {
    case "made-up":
      return madeUpCatalog;
    case "tcgpriceapi":
      return createTcgPriceApi(tools);
    default:
      throw new SettingsError("CATALOG_SOURCE isn't a card source.");
  }
};

export const getCardsPerDay = ({ env }: JobTools): number =>
  readCount(env, "CATALOG_CARDS_PER_DAY");

/** Only "true" counts, so a mistake keeps the pictures hidden. */
export const mayShowPictures = ({ env }: JobTools): boolean =>
  env.SHOW_PROVIDER_PICTURES === "true";
