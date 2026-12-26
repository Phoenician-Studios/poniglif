/*
 * What we may ask of each provider in a month. Neither charges for going over:
 * they stop answering. The prices are here so that a test can check that no
 * choice of plans costs more than the budget. They were read on their sites on
 * December 26, 2026.
 */

/** The most that data may cost in a month, from OP-18. */
export const MONTHLY_BUDGET_CENTS = 100_00;

export const COMPSAPI_PLANS = {
  free: { monthlyCents: 0, requestsPerMonth: 100 },
  starter: { monthlyCents: 9_00, requestsPerMonth: 5_000 },
  growth: { monthlyCents: 29_00, requestsPerMonth: 25_000 },
  pro: { monthlyCents: 79_00, requestsPerMonth: 100_000 },
};

export type CompsApiPlan = keyof typeof COMPSAPI_PLANS;

/**
 * The catalog load uses this provider too, so prices take only a part of what
 * a day allows: 100 printings on the free plan, and 1,000 on Starter.
 */
export const TCGPRICEAPI_PLANS = {
  free: {
    monthlyCents: 0,
    requestsPerMonth: 1_500,
    printingsPerRequest: 1,
    pricesPerDay: 40,
  },
  starter: {
    monthlyCents: 7_99,
    requestsPerMonth: 12_000,
    printingsPerRequest: 20,
    pricesPerDay: 600,
  },
};

export type TcgPriceApiPlan = keyof typeof TCGPRICEAPI_PLANS;

/** The provider won't be asked again this month. */
export class BudgetError extends Error {
  override name = "BudgetError";
}
