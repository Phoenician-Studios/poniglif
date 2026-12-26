import {
  type SetToLoad,
  addLoadedCards,
  countLoadedCards,
  finishJobRun,
  finishSet,
  isJobRunning,
  listSetsToLoad,
  savePrintings,
  saveSets,
  showPictures,
  startJobRun,
} from "@poniglif/db";
import { type CatalogSource, ProviderLimitError } from "@poniglif/providers";
import { z } from "zod";
import {
  getCardsPerDay,
  getCatalogSource,
  mayShowPictures,
} from "./catalog-settings";
import type { Job, JobTools } from "./job";

/** The name in job_run. The messages have names of their own. */
const RUN_NAME = "load-catalog";

/** A set we've never loaded counts as this many cards. Most have fewer. */
const CARDS_IN_NEW_SET = 160;

/** A run can wait for a provider's limit, but one this old has died. */
const LONGEST_RUN_MS = 3 * 24 * 60 * 60 * 1000;

/** The first sets that fit in a day, and always at least one. */
export const setsForToday = <Item extends Pick<SetToLoad, "printings">>(
  sets: Item[],
  cardsPerDay: number,
): Item[] => {
  let cards = 0;
  return sets.filter((set, place) => {
    cards += set.printings || CARDS_IN_NEW_SET;
    return place === 0 || cards <= cardsPerDay;
  });
};

const setMessage = z.object({
  job: z.literal("load-catalog-sets"),
  runId: z.string(),
  /** The set being loaded, and then the ones after it. */
  sets: z.array(z.object({ code: z.string(), providerId: z.string() })).min(1),
  /** Empty for the first page. */
  page: z.string().nullable(),
  /** When this set's load started, so a retry carries on with the same one. */
  setStartedAt: z.number().nullable(),
  /** What the run did so far. */
  done: z.object({
    sets: z.number(),
    printings: z.number(),
    hidden: z.number(),
    skipped: z.number(),
  }),
});
type SetMessage = z.output<typeof setMessage>;

/** Goes on to the next set, or ends the run after the last one. */
const goOn = async (message: SetMessage, { db, send }: JobTools) => {
  const [, ...sets] = message.sets;
  if (sets.length === 0) {
    await finishJobRun(db, message.runId, { details: message.done });
    return;
  }
  await send([{ ...message, sets, page: null, setStartedAt: null }]);
};

/**
 * Finds the provider's sets, so a new one needs no code change, and picks the
 * ones to load today. New sets come first, then the ones loaded longest ago.
 */
export const loadCatalog: Job = {
  run: async (_, tools) => {
    const { db, send } = tools;
    const source = getCatalogSource(tools);
    await showPictures(db, source.provider, mayShowPictures(tools));
    if (await isJobRunning(db, RUN_NAME, LONGEST_RUN_MS)) return;

    await saveSets(db, source.provider, await source.listSets());
    const sets = setsForToday(
      await listSetsToLoad(db, source.provider),
      getCardsPerDay(tools),
    );

    const runId = await startJobRun(db, RUN_NAME, { source: source.provider });
    const done = { sets: 0, printings: 0, hidden: 0, skipped: 0 };
    if (sets.length === 0) {
      await finishJobRun(db, runId, { details: done });
      return;
    }
    const message: SetMessage = {
      job: "load-catalog-sets",
      runId,
      sets: sets.map(({ code, providerId }) => ({ code, providerId })),
      page: null,
      setStartedAt: null,
      done,
    };
    try {
      await send([message]);
    } catch (error) {
      // Otherwise the next try would think that this run is still going.
      await finishJobRun(db, runId, { error });
      throw error;
    }
  },

  giveUp: async (_, error, { db }) => {
    await finishJobRun(db, await startJobRun(db, RUN_NAME), { error });
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * One page from the provider. If it might not fit in what the load may still
 * take today, this throws, and the queue tries again tomorrow. The first page of
 * a day always fits.
 */
const takePage = async (
  source: CatalogSource,
  setId: string,
  page: string | null,
  tools: JobTools,
) => {
  const { db } = tools;
  const { provider, pageSize } = source;
  const now = Date.now();
  const today = { provider, day: new Date(now).toISOString().slice(0, 10) };
  const taken = await countLoadedCards(db, today);
  if (taken > 0 && taken + pageSize > getCardsPerDay(tools)) {
    throw new ProviderLimitError(
      `The catalog load took ${taken} cards from ${provider} today`,
      Math.ceil((DAY_MS - (now % DAY_MS)) / 1000),
    );
  }

  const found = await source.listPrintings({ id: setId }, page);
  const cards = found.printings.length + found.skipped;
  await addLoadedCards(db, { ...today, cards });
  return found;
};

/** Loads one page of a set, then puts the next page or set in the queue. */
export const loadCatalogSets: Job = {
  run: async (body, tools) => {
    const message = setMessage.parse(body);
    const { db, send } = tools;
    const source = getCatalogSource(tools);
    const [set] = message.sets;
    const setStartedAt = message.setStartedAt ?? Date.now();
    const saved = {
      provider: source.provider,
      setCode: set!.code,
      loadStartedAt: new Date(setStartedAt),
    };

    const { printings, skipped, nextPage } = await takePage(
      source,
      set!.providerId,
      message.page,
      tools,
    );
    await savePrintings(db, {
      ...saved,
      arePicturesShown: mayShowPictures(tools),
      printings,
    });

    const done = {
      ...message.done,
      printings: message.done.printings + printings.length,
      skipped: message.done.skipped + skipped,
    };
    if (nextPage !== null) {
      await send([{ ...message, page: nextPage, setStartedAt, done }]);
      return;
    }

    const { hidden } = await finishSet(db, saved);
    done.sets += 1;
    done.hidden += hidden;
    await goOn({ ...message, done }, tools);
  },

  // The run counts as failed, but the other sets still get their turn.
  giveUp: async (body, error, tools) => {
    const message = setMessage.parse(body);
    await finishJobRun(tools.db, message.runId, {
      error,
      details: { ...message.done, failedSet: message.sets[0]!.code },
    });
    await goOn(message, tools);
  },
};
