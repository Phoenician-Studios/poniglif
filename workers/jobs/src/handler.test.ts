import type {
  Message,
  MessageBatch,
  ScheduledController,
} from "@cloudflare/workers-types";
import { ProviderError, ProviderLimitError } from "@poniglif/providers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MOST_RETRIES, createHandler } from "./handler";
import type { Job, JobMessage, JobsEnv } from "./job";

const sendBatch = vi.fn<(messages: { body: unknown }[]) => Promise<void>>();
// These jobs never touch the database.
const env = { DB: {}, JOBS: { sendBatch } } as unknown as JobsEnv;

const writeEntry = vi.fn();

const handle = (
  jobs: Record<string, Job>,
  schedule: Record<string, JobMessage[]> = {},
) => createHandler({ jobs, schedule, writeEntry });

const messageOf = (body: JobMessage, attempts = 1) =>
  ({
    body,
    attempts,
    ack: vi.fn(),
    retry: vi.fn(),
  }) as unknown as Message<JobMessage>;

const deliver = (
  jobs: Record<string, Job>,
  ...messages: Message<JobMessage>[]
) =>
  handle(jobs).queue({ messages } as unknown as MessageBatch<JobMessage>, env);

const failWith = (error: Error): Job => ({
  run: () => Promise.reject(error),
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  sendBatch.mockReset().mockResolvedValue();
  writeEntry.mockReset();
});

afterEach(() => vi.restoreAllMocks());

describe("the schedule", () => {
  it("puts each time's jobs in the queue", async () => {
    const { scheduled } = handle({}, { "0 5 * * *": [{ job: "example" }] });

    await scheduled({ cron: "0 5 * * *" } as ScheduledController, env);

    expect(sendBatch.mock.calls).toEqual([
      [[{ body: { job: "example" }, contentType: "json" }]],
    ]);
  });

  it("fails loudly at a time without jobs", async () => {
    await expect(
      handle({}).scheduled({ cron: "1 1 * * *" } as ScheduledController, env),
    ).rejects.toThrow();
  });
});

describe("the queue", () => {
  it("does the work and marks it as done", async () => {
    const run = vi.fn(async () => {});
    const message = messageOf({ job: "example", set: "TS01" });

    await deliver({ example: { run } }, message);

    expect(run).toHaveBeenCalledWith(
      { job: "example", set: "TS01" },
      expect.anything(),
    );
    expect(message.ack).toHaveBeenCalledOnce();
    expect(message.retry).not.toHaveBeenCalled();
  });

  it("carries on with the next message when one fails", async () => {
    const run = vi.fn(async () => {});
    const failed = messageOf({ job: "broken" });
    const next = messageOf({ job: "example" });

    await deliver(
      { broken: failWith(new Error()), example: { run } },
      failed,
      next,
    );

    expect(failed.ack).not.toHaveBeenCalled();
    expect(failed.retry).toHaveBeenCalledOnce();
    expect(next.ack).toHaveBeenCalledOnce();
  });

  it.each([
    ["as long as the provider asked", new ProviderLimitError("", 90), 1, 90],
    ["at most 12 hours", new ProviderLimitError("", 80_000), 1, 43_200],
    ["a little after the first failure", new ProviderError(""), 1, 30],
    ["longer after each failure", new Error(), 4, 240],
  ])("waits %s", async (_, error, attempts, delaySeconds) => {
    const message = messageOf({ job: "broken" }, attempts);

    await deliver({ broken: failWith(error) }, message);

    expect(message.retry).toHaveBeenCalledWith({ delaySeconds });
  });

  it("gives up after the last try", async () => {
    const error = new Error();
    const giveUp = vi.fn(async () => {});
    const broken = { ...failWith(error), giveUp };
    const body = { job: "broken" };

    await deliver({ broken }, messageOf(body, MOST_RETRIES));
    expect(giveUp).not.toHaveBeenCalled();

    const last = messageOf(body, MOST_RETRIES + 1);
    await deliver({ broken }, last);
    expect(giveUp).toHaveBeenCalledExactlyOnceWith(
      body,
      error,
      expect.anything(),
    );
    // This is what moves it to the dead-letter queue.
    expect(last.retry).toHaveBeenCalledOnce();
  });

  it("carries on when giving up fails too", async () => {
    const broken = {
      ...failWith(new Error()),
      giveUp: () => Promise.reject(new Error()),
    };
    const run = vi.fn(async () => {});
    const last = messageOf({ job: "broken" }, MOST_RETRIES + 1);

    await deliver(
      { broken, example: { run } },
      last,
      messageOf({ job: "example" }),
    );

    expect(last.retry).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledOnce();
  });

  it("keeps a message whose job doesn't exist", async () => {
    const message = messageOf({ job: "from-a-newer-version" });

    await deliver({}, message);

    expect(message.ack).not.toHaveBeenCalled();
    expect(message.retry).toHaveBeenCalledOnce();
  });

  it("sends more than 100 messages in several goes", async () => {
    const run: Job["run"] = (_, { send }) =>
      send(Array.from({ length: 250 }, () => ({ job: "small" })));

    await deliver({ big: { run } }, messageOf({ job: "big" }));

    expect(sendBatch.mock.calls.map(([sent]) => sent.length)).toEqual([
      100, 100, 50,
    ]);
  });

  it("logs the job, never the error's message", async () => {
    await deliver(
      { broken: failWith(new Error("mika@example.com")) },
      messageOf({ job: "broken" }),
    );

    expect(writeEntry).toHaveBeenCalledWith(
      "error",
      expect.objectContaining({ job: "broken", result: "will try again" }),
    );
    expect(JSON.stringify(writeEntry.mock.calls)).not.toContain("mika");
  });
});
