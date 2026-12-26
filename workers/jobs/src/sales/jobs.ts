import { addDays, daysBetween, toPlainDate } from "@poniglif/core";
import {
  type CardToCheck,
  type Database,
  countRequests,
  finishJobRun,
  listCardsToCheck,
  listPrintingsToPrice,
  saveReferencePrices,
  startJobRun,
} from "@poniglif/db";
import { BudgetError, ProviderLimitError } from "@poniglif/providers";
import { z } from "zod";
import type { Job, JobTools } from "../job";
import { checkCard } from "./check-card";
import { type SalesSetup, createSalesSetup } from "./sources";

/** The name in the queue and in the job_run table. */
export const DAILY_SALES = "daily-sales";
const CHECK_SALES = "check-sales";

/** Few enough that a step that fails doesn't repeat much. */
const CARDS_PER_STEP = 5;

/** Cards that nobody owns are checked once a week. */
const DAYS_BETWEEN_OTHERS = 7;

/** Reference prices only tell printings apart, so they can be a bit old. */
const REFERENCE_PRICE_DAYS = 14;

/**
 * Each message checks a few cards and then sends the next one. The database
 * knows which cards are done, so a message that arrives twice repeats nothing.
 */
const stepSchema = z.object({
  job: z.literal(CHECK_SALES),
  runId: z.string(),
  day: z.iso.date(),
  /** What we may still ask for today. Null means there's no limit. */
  requestsLeft: z.number().nullable(),
  pricesLeft: z.number(),
  /** Cards that went wrong. They get one more try at the end. */
  skipped: z.array(z.string()),
  isLastRound: z.boolean(),
  hasPriceError: z.boolean(),
  done: z.object({
    cards: z.number(),
    added: z.number(),
    setAside: z.number(),
  }),
});

type Step = z.output<typeof stepSchema>;

/** Some cards or prices couldn't be checked, though the rest could. */
class IncompleteError extends Error {
  override name = "IncompleteError";
}

const monthOf = (day: string) => day.slice(0, 7);

/** Spreads what's left of the month's requests over its remaining days. */
const requestsForToday = async (
  db: Database,
  { sales, salesRequestsPerMonth }: SalesSetup,
  day: string,
): Promise<number | null> => {
  if (salesRequestsPerMonth === null) return null;

  const month = monthOf(day);
  const used = await countRequests(db, { provider: sales.provider, month });
  const nextMonth = `${monthOf(addDays(`${month}-28`, 4))}-01`;
  const left = Math.max(0, salesRequestsPerMonth - used);
  return Math.ceil(left / daysBetween(day, nextMonth));
};

const finish = (
  db: Database,
  { runId, done, skipped, hasPriceError }: Step,
  error: Error | undefined = skipped.length > 0 || hasPriceError
    ? new IncompleteError()
    : undefined,
) =>
  finishJobRun(db, runId, {
    details: { ...done, failedCards: skipped.length },
    error,
  });

/** Gets the reference prices these cards need, if today's limit allows it. */
const refreshPrices = async (
  db: Database,
  { prices }: SalesSetup,
  cards: CardToCheck[],
  step: Step,
): Promise<Pick<Step, "pricesLeft" | "hasPriceError">> => {
  const { provider, printingsPerRequest } = prices;
  let { pricesLeft } = step;
  if (pricesLeft <= 0) return step;

  const due = await listPrintingsToPrice(db, {
    cardNumbers: cards.map(({ number }) => number),
    provider,
    olderThan: addDays(step.day, -REFERENCE_PRICE_DAYS),
  });
  const wanted = due.slice(0, pricesLeft);
  try {
    for (let at = 0; at < wanted.length; at += printingsPerRequest) {
      const some = wanted.slice(at, at + printingsPerRequest);
      const found = await prices.listPrices(
        some.map(({ providerId }) => providerId),
      );
      await saveReferencePrices(
        db,
        some.map(({ id, providerId }) => ({
          printingId: id,
          priceCents: found.get(providerId) ?? null,
        })),
        step.day,
      );
      pricesLeft -= some.length;
    }
    return { pricesLeft, hasPriceError: step.hasPriceError };
  } catch (error) {
    console.error(error);
    // Sales that can't be matched without a price are set aside and tried
    // again later, so carry on without more prices today.
    const isLimit =
      error instanceof ProviderLimitError || error instanceof BudgetError;
    return { pricesLeft: 0, hasPriceError: step.hasPriceError || !isLimit };
  }
};

const checkNextCards = async (step: Step, { db, env, send }: JobTools) => {
  const { day, done } = step;
  const setup = createSalesSetup(env, db, monthOf(day));
  const skipped = new Set(step.skipped);
  let { requestsLeft } = step;
  const hasRequests = () => requestsLeft === null || requestsLeft > 0;

  const due = hasRequests()
    ? await listCardsToCheck(db, {
        provider: setup.prices.provider,
        today: day,
        othersBefore: addDays(day, 1 - DAYS_BETWEEN_OTHERS),
        limit: CARDS_PER_STEP + skipped.size,
      })
    : [];
  const cards = due
    .filter(({ number }) => !skipped.has(number))
    .slice(0, CARDS_PER_STEP);

  if (cards.length === 0) {
    // Another run this month took everything, so the team should know.
    if (done.cards === 0 && !hasRequests()) {
      return finish(db, step, new BudgetError());
    }
    if (skipped.size === 0 || step.isLastRound || !hasRequests()) {
      return finish(db, step);
    }
    return send([{ ...step, skipped: [], isLastRound: true }]);
  }

  const priceState = await refreshPrices(db, setup, cards, step);
  const next = (): Step => ({
    ...step,
    ...priceState,
    requestsLeft,
    skipped: [...skipped],
    done,
  });

  let checked = 0;
  let lastError: unknown;
  for (const card of cards) {
    if (!hasRequests()) break;
    try {
      const { added, setAside } = await checkCard(db, {
        card,
        day,
        source: setup.sales,
        printingsFrom: setup.prices.provider,
        takeRequest: () => {
          if (!hasRequests()) return false;
          if (requestsLeft !== null) requestsLeft -= 1;
          return true;
        },
      });
      checked += 1;
      done.cards += 1;
      done.added += added;
      done.setAside += setAside;
    } catch (error) {
      if (error instanceof BudgetError) return finish(db, next(), error);
      lastError = error;
      // Wait as long as the provider asks, but keep what was done so far.
      if (error instanceof ProviderLimitError) break;
      console.error(error);
      skipped.add(card.number);
    }
  }
  // Nothing worked, so the provider is probably down. Try this step later.
  if (checked === 0 && lastError) throw lastError;
  return send([next()]);
};

/** Starts the day's run. */
const dailySales: Job = {
  run: async (_, { db, env, send }) => {
    const day = toPlainDate(new Date());
    const runId = await startJobRun(db, DAILY_SALES, { day });
    try {
      const setup = createSalesSetup(env, db, monthOf(day));
      const step: Step = {
        job: CHECK_SALES,
        runId,
        day,
        requestsLeft: await requestsForToday(db, setup, day),
        pricesLeft: setup.pricesPerDay,
        skipped: [],
        isLastRound: false,
        hasPriceError: false,
        done: { cards: 0, added: 0, setAside: 0 },
      };
      await send([step]);
    } catch (error) {
      await finishJobRun(db, runId, { error });
      throw error;
    }
  },
};

const checkSales: Job = {
  run: (message, tools) => checkNextCards(stepSchema.parse(message), tools),
  giveUp: async (message, error, { db }) => {
    const { runId, done } = stepSchema.parse(message);
    await finishJobRun(db, runId, { details: done, error });
  },
};

export const SALES_JOBS: Record<string, Job> = {
  [DAILY_SALES]: dailySales,
  [CHECK_SALES]: checkSales,
};
