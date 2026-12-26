import {
  type Database,
  jobRun,
  listSetsToLoad,
  searchPrintings,
} from "@poniglif/db";
import { openEmptyDatabase } from "@poniglif/db/testing";
import { ProviderLimitError, madeUpCatalog } from "@poniglif/providers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { JobMessage, JobTools, JobsEnv } from "./job";
import { JOBS } from "./jobs";
import { setsForToday } from "./load-catalog";

let db: Database;
let close: () => Promise<void>;
let queue: JobMessage[];

const toolsWith = (env: Partial<JobsEnv> = {}): JobTools => ({
  db,
  env: {
    CATALOG_SOURCE: "made-up",
    CATALOG_CARDS_PER_DAY: "400",
    ...env,
  } as JobsEnv,
  send: async (messages) => {
    // The real queue also only holds JSON.
    queue.push(...(JSON.parse(JSON.stringify(messages)) as JobMessage[]));
  },
});

const doNext = async (tools = toolsWith()) => {
  const message = queue[0]!;
  await JOBS[message.job]!.run(message, tools);
  queue.shift();
};

const doAll = async () => {
  while (queue.length > 0) await doNext();
};

const load = async () => {
  queue.push({ job: "load-catalog" });
  await doAll();
};

const listRuns = async () =>
  (await db.select().from(jobRun).orderBy(jobRun.startedAt)).map(
    ({ job, status, errorType, details }) => ({
      job,
      status,
      errorType,
      details,
    }),
  );

const find = async (query: string) =>
  (await searchPrintings(db, { query })).printings;

beforeEach(async () => {
  queue = [];
  ({ db, close } = await openEmptyDatabase());
}, 60_000);

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await close?.();
});

describe("loading the catalog", () => {
  it("finds a new set, and its cards can be searched", async () => {
    await load();

    expect(await find("ts10")).toHaveLength(5);
    expect(await find("odd fennimore")).toMatchObject([
      { cardNumber: "TS10-002", variant: "Regular" },
      { cardNumber: "TS10-002", variant: "Alternate Art, Manga" },
    ]);
    expect(await listRuns()).toEqual([
      {
        job: "load-catalog",
        status: "succeeded",
        errorType: null,
        details: {
          source: "sample",
          sets: 1,
          printings: 5,
          hidden: 0,
          skipped: 0,
          failedSets: {},
          progressAt: expect.any(Number),
        },
      },
    ]);
  });

  it("changes nothing the second time", async () => {
    await load();
    const before = await find("");

    await load();

    expect(await find("")).toEqual(before);
    expect(await listRuns()).toHaveLength(2);
  });

  it("carries on from the page where the provider failed", async () => {
    queue.push({ job: "load-catalog" });
    await doNext();
    await doNext();
    vi.spyOn(madeUpCatalog, "listPrintings").mockRejectedValueOnce(
      new ProviderLimitError("busy", 60),
    );

    await expect(doNext()).rejects.toThrow("busy");
    expect(await find("ts10")).toHaveLength(2);

    await doAll();
    expect(await find("ts10")).toHaveLength(5);
    expect(await listRuns()).toMatchObject([{ status: "succeeded" }]);
  });

  it("stops at the day's limit and goes on the next day", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 26, 3, 15) });
    const tools = toolsWith({ CATALOG_CARDS_PER_DAY: "4" });
    queue.push({ job: "load-catalog" });
    for (let done = 0; done < 3; done += 1) await doNext(tools);

    await expect(doNext(tools)).rejects.toMatchObject({
      name: "ProviderLimitError",
      retryAfterSeconds: 20.75 * 60 * 60,
    });
    expect(await find("ts10")).toHaveLength(4);

    vi.setSystemTime(Date.UTC(2026, 11, 27));
    await doNext(tools);
    expect(queue).toEqual([]);
    expect(await find("ts10")).toHaveLength(5);
  });

  it("doesn't start while another run is going", async () => {
    queue.push({ job: "load-catalog" });
    await doNext();
    await JOBS["load-catalog"]!.run({ job: "load-catalog" }, toolsWith());

    expect(queue).toHaveLength(1);
    expect(await listRuns()).toHaveLength(1);
  });

  it("doesn't start next to a long run that still makes progress", async () => {
    // The database itself writes the start, so these count from the real time.
    const start = Date.now();
    const day = (number: number) => start + number * 24 * 60 * 60 * 1000;
    vi.useFakeTimers({ toFake: ["Date"], now: day(0) });
    queue.push({ job: "load-catalog" });
    await doNext();
    vi.setSystemTime(day(4));
    await doNext();

    const startAgain = () =>
      JOBS["load-catalog"]!.run({ job: "load-catalog" }, toolsWith());
    vi.setSystemTime(day(8));
    await startAgain();
    expect(await listRuns()).toHaveLength(1);

    vi.setSystemTime(day(10));
    await startAgain();
    expect(await listRuns()).toHaveLength(2);
  });

  it("goes on with the other sets after giving up on one", async () => {
    const { listSets, listPrintings } = madeUpCatalog;
    vi.spyOn(madeUpCatalog, "listSets").mockImplementation(async () => [
      { id: "broken", code: "TS00", name: "Broken" },
      ...(await listSets()),
    ]);
    vi.spyOn(madeUpCatalog, "listPrintings").mockImplementation(
      async (set, page) => {
        if (set.id === "broken") throw new RangeError("no such set");
        return listPrintings(set, page);
      },
    );
    queue.push({ job: "load-catalog" });
    await doNext();
    await expect(doNext()).rejects.toThrow(RangeError);

    const message = queue.shift()!;
    await JOBS[message.job]!.giveUp!(message, new RangeError(), toolsWith());
    expect(await listRuns()).toMatchObject([{ status: "running" }]);
    await doAll();

    expect(await find("ts10")).toHaveLength(5);
    expect(await listRuns()).toMatchObject([
      {
        status: "failed",
        errorType: "FailedSetsError",
        details: { sets: 1, failedSets: { TS00: "RangeError" } },
      },
    ]);
    const [next] = await listSetsToLoad(db, "sample");
    expect(next).toMatchObject({ code: "TS00", printings: 0 });
  });

  it("ends the run when the queue can't take the other sets", async () => {
    const [set] = await madeUpCatalog.listSets();
    vi.spyOn(madeUpCatalog, "listSets").mockResolvedValue([
      set!,
      { id: "other", code: "TS00", name: "Other" },
    ]);
    queue.push({ job: "load-catalog" });
    await doNext();
    const tools = { ...toolsWith(), send: () => Promise.reject(new Error()) };
    const message = queue[0]!;

    await expect(
      JOBS[message.job]!.giveUp!(message, new RangeError(), tools),
    ).rejects.toThrow();

    expect(await listRuns()).toMatchObject([{ status: "failed" }]);
  });

  it("records a run that couldn't even start", async () => {
    const tools = toolsWith({ CATALOG_SOURCE: "tcgpriceapi" });
    const message = { job: "load-catalog" };

    const error = await JOBS["load-catalog"]!.run(message, tools).catch(
      (error: unknown) => error,
    );
    await JOBS["load-catalog"]!.giveUp!(message, error, tools);

    expect(await listRuns()).toMatchObject([
      { status: "failed", errorType: "SettingsError" },
    ]);
  });
});

describe("the sets for one day", () => {
  const sets = [0, 100, 200, 10].map((printings) => ({ printings }));

  it("are the first ones that fit, counting a new set as 160 cards", () => {
    expect(setsForToday(sets, 400)).toEqual(sets.slice(0, 2));
    expect(setsForToday(sets, 470)).toEqual(sets);
  });

  it("include one set, however big", () => {
    expect(setsForToday([{ printings: 900 }, ...sets], 400)).toEqual([
      { printings: 900 },
    ]);
  });
});
