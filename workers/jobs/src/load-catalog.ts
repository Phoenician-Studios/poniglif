import {
  type SetToLoad,
  addLoadedCards,
  countLoadedCards,
  finishJobRun,
  finishSet,
  isJobRunning,
  listSetsToLoad,
  recordJobProgress,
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

/**
 * A run can wait for a provider's limit. All tries of one message take at most 4
 * days, so a run without progress for longer has died.
 */
const LONGEST_PAUSE_MS = 5 * 24 * 60 * 60 * 1000;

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
    /** The sets that kept failing, and with what kind of error. */
    failedSets: z.record(z.string(), z.string()),
  }),
});
type SetMessage = z.output<typeof setMessage>;

/** The run went on to the end, but without one or more of its sets. */
class FailedSetsError extends Error {
  override name = "FailedSetsError";
}

/** Goes on to the next set, or ends the run after the last one. */
const goOn = async (message: SetMessage, { db, send }: JobTools) => {
  const [, ...sets] = message.sets;
  if (sets.length === 0) {
    const { done, runId } = message;
    const hasFailed = Object.keys(done.failedSets).length > 0;
    await finishJobRun(db, runId, {
      details: done,
      error: hasFailed ? new FailedSetsError() : undefined,
    });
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
    if (await isJobRunning(db, RUN_NAME, LONGEST_PAUSE_MS)) return;

    await saveSets(db, source.provider, await source.listSets());
    const sets = setsForToday(
      await listSetsToLoad(db, source.provider),
      getCardsPerDay(tools),
    );

    const runId = await startJobRun(db, RUN_NAME, { source: source.provider });
    const done = {
      sets: 0,
      printings: 0,
      hidden: 0,
      skipped: 0,
      failedSets: {},
    };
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
    await recordJobProgress(db, message.runId, done);
    if (nextPage !== null) {
      await send([{ ...message, page: nextPage, setStartedAt, done }]);
      return;
    }

    const { hidden } = await finishSet(db, saved);
    done.sets += 1;
    done.hidden += hidden;
    await goOn({ ...message, done }, tools);
  },

  // The other sets still get their turn. The run only ends after them, so that
  // the next night's run doesn't start next to it.
  giveUp: async (body, error, tools) => {
    const message = setMessage.parse(body);
    const failedSets = {
      ...message.done.failedSets,
      [message.sets[0]!.code]: error instanceof Error ? error.name : "Error",
    };
    const done = { ...message.done, failedSets };
    try {
      await goOn({ ...message, done }, tools);
    } catch (error) {
      // Nothing goes on with this run, so it mustn't hold up the next one.
      await finishJobRun(tools.db, message.runId, { error, details: done });
      throw error;
    }
  },
};
