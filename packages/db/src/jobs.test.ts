import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type Database,
  countRequests,
  finishJobRun,
  jobRun,
  reserveRequest,
  startJobRun,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
}, 60_000);

afterAll(async () => {
  await close?.();
});

const readRun = async (id: string) => {
  const [run] = await db.select().from(jobRun).where(eq(jobRun.id, id));
  return run!;
};

describe("a job run", () => {
  it("is running until it's finished", async () => {
    const id = await startJobRun(db, "example", { sets: 2 });

    expect(await readRun(id)).toMatchObject({
      job: "example",
      status: "running",
      finishedAt: null,
      details: { sets: 2 },
    });

    await finishJobRun(db, id, { details: { cards: 5 } });

    const run = await readRun(id);
    expect(run).toMatchObject({
      status: "succeeded",
      errorType: null,
      details: { sets: 2, cards: 5 },
    });
    expect(run.finishedAt!.getTime()).toBeGreaterThanOrEqual(
      run.startedAt.getTime(),
    );
  });

  it("keeps the type of an error, never its message", async () => {
    const id = await startJobRun(db, "example");

    await finishJobRun(db, id, { error: new TypeError("mika@example.com") });

    const run = await readRun(id);
    expect(run).toMatchObject({ status: "failed", errorType: "TypeError" });
    expect(JSON.stringify(run)).not.toContain("mika");
  });

  it("can only end once", async () => {
    const id = await startJobRun(db, "example");
    await finishJobRun(db, id, { error: new Error() });
    await finishJobRun(db, id);

    expect((await readRun(id)).status).toBe("failed");
  });
});

describe("reserving a request to a provider", () => {
  const reserve = (provider: string, limit: number, month = "2026-12") =>
    reserveRequest(db, { provider, month, limit });

  it("stops at the month's limit, and starts again next month", async () => {
    expect(await reserve("a", 2)).toBe(true);
    expect(await reserve("a", 2)).toBe(true);
    expect(await reserve("a", 2)).toBe(false);
    expect(await reserve("b", 2)).toBe(true);
    expect(await reserve("a", 2, "2027-01")).toBe(true);
    expect(await reserve("a", 3)).toBe(true);
  });

  it("refuses everything when nothing is allowed", async () => {
    expect(await reserve("none", 0)).toBe(false);
  });

  it("never goes over when requests arrive together", async () => {
    const answers = await Promise.all(
      Array.from({ length: 10 }, () => reserve("busy", 4)),
    );

    expect(answers.filter(Boolean)).toHaveLength(4);
    const month = "2026-12";
    expect(await countRequests(db, { provider: "busy", month })).toBe(4);
    expect(await countRequests(db, { provider: "unused", month })).toBe(0);
  });
});
