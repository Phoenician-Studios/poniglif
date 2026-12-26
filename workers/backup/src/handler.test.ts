import { type Database, jobRun, user } from "@poniglif/db";
import { openEmptyDatabase } from "@poniglif/db/testing";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { DELETED_ACCOUNTS_KEY } from "./deletions";
import { type BackupEnv, DELETIONS_CRON, createHandler } from "./handler";

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
}, 30_000);
afterAll(() => close());
beforeEach(() => db.delete(jobRun));

const NIGHTLY = "0 9 * * *";
const handler = createHandler(() => {});

const openEnv = () => {
  const saved: string[] = [];
  const env: BackupEnv = {
    DB: db.$client as unknown as BackupEnv["DB"],
    BACKUPS: {
      get: async () => null,
      put: async (key) => void saved.push(key),
      createMultipartUpload: async (key) => ({
        uploadPart: async (partNumber) => ({ partNumber, etag: "" }),
        complete: async () => void saved.push(key),
        abort: async () => undefined,
      }),
    },
  };
  return { env, saved };
};

it("makes a backup at night and records that it worked", async () => {
  const { env, saved } = openEnv();
  await handler.scheduled({ cron: NIGHTLY }, env);

  const day = new Date().toISOString().slice(0, 10);
  expect(saved).toEqual([
    expect.stringMatching(new RegExp(`^database/${day}T.+\\.sql\\.gz$`)),
    `database/${day}.json`,
  ]);
  expect(await db.select().from(jobRun)).toMatchObject([
    { job: "backup", status: "succeeded", details: { rows: { user: 0 } } },
  ]);
});

it("records a failure without its message", async () => {
  const { env } = openEnv();
  env.BACKUPS.createMultipartUpload = async () => {
    throw new TypeError("someone@example.com");
  };
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(handler.scheduled({ cron: NIGHTLY }, env)).rejects.toThrow();
  log.mockRestore();

  const runs = await db.select().from(jobRun);
  expect(runs).toMatchObject([{ status: "failed", errorType: "TypeError" }]);
  expect(JSON.stringify(runs)).not.toContain("example.com");
});

it("only saves the deleted accounts the rest of the day", async () => {
  await db
    .insert(user)
    .values({ id: "gone", name: "Test", email: "gone@example.com" });
  await db.delete(user).where(eq(user.id, "gone"));
  const { env, saved } = openEnv();
  await handler.scheduled({ cron: DELETIONS_CRON }, env);

  expect(saved).toEqual([DELETED_ACCOUNTS_KEY]);
  expect(await db.select().from(jobRun)).toEqual([]);
});
