import type {
  Message,
  MessageBatch,
  ScheduledController,
} from "@cloudflare/workers-types";
import { createDb } from "@poniglif/db";
import { type WriteEntry, withLogDetails } from "@poniglif/logging";
import { ProviderError } from "@poniglif/providers";
import type { Job, JobMessage, JobTools, JobsEnv } from "./job";

type JobsSetup = {
  jobs: Record<string, Job>;
  schedule: Record<string, JobMessage[]>;
  writeEntry: WriteEntry;
};

/** The same number as max_retries in wrangler.jsonc. A test checks it. */
export const MOST_RETRIES = 8;

/** Queues can't hold a message back for longer than 12 hours. */
const LONGEST_WAIT_SECONDS = 12 * 60 * 60;

/** Queues takes at most 100 messages at once. */
const MESSAGES_PER_SEND = 100;

const FIRST_WAIT_SECONDS = 30;

/** Waits as long as the provider asked, or twice as long after each try. */
const waitAfter = (error: unknown, attempts: number): number => {
  const asked =
    error instanceof ProviderError ? error.retryAfterSeconds : undefined;
  return Math.min(
    asked ?? FIRST_WAIT_SECONDS * 2 ** (attempts - 1),
    LONGEST_WAIT_SECONDS,
  );
};

const createTools = (env: JobsEnv): JobTools => ({
  env,
  db: createDb(env.DB),
  send: async (messages) => {
    for (let at = 0; at < messages.length; at += MESSAGES_PER_SEND) {
      await env.JOBS.sendBatch(
        messages
          .slice(at, at + MESSAGES_PER_SEND)
          .map((body) => ({ body, contentType: "json" })),
      );
    }
  },
});

/** Puts scheduled work in the queue, and does the work the queue delivers. */
export const createHandler = ({ jobs, schedule, writeEntry }: JobsSetup) => {
  const doOne = async (message: Message<JobMessage>, tools: JobTools) => {
    const { body, attempts } = message;
    const startedAt = Date.now();
    const log = (level: "info" | "error", result: string) =>
      writeEntry(level, {
        event: "job",
        job: body.job,
        result,
        attempts,
        durationMs: Date.now() - startedAt,
      });
    const job = jobs[body.job];

    try {
      if (!job) throw new Error("No job has this name.");
      await job.run(body, tools);
      message.ack();
      log("info", "done");
    } catch (error) {
      console.error(error);
      const isLastTry = attempts > MOST_RETRIES;
      // If this fails too, the other messages still get their turn.
      if (isLastTry) {
        await job?.giveUp?.(body, error, tools).catch(console.error);
      }
      // After the last try, this moves it to the dead-letter queue.
      message.retry({ delaySeconds: waitAfter(error, attempts) });
      log("error", isLastTry ? "gave up" : "will try again");
    }
  };

  return {
    scheduled: async ({ cron }: ScheduledController, env: JobsEnv) => {
      const messages = schedule[cron];
      if (!messages) throw new Error("Nothing is scheduled at this time.");
      await createTools(env).send(messages);
    },

    queue: async (batch: MessageBatch<JobMessage>, env: JobsEnv) => {
      const tools = createTools(env);
      for (const message of batch.messages) {
        await withLogDetails({ job: message.body.job }, () =>
          doOne(message, tools),
        );
      }
    },
  };
};
