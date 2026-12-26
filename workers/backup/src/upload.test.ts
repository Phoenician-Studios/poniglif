import { gunzipSync } from "node:zlib";
import { expect, it } from "vitest";
import type { BackupBucket } from "./platform";
import { uploadCompressed } from "./upload";

const openBucket = () => {
  const parts: Uint8Array[] = [];
  const done: string[] = [];
  const bucket: BackupBucket = {
    get: async () => null,
    put: async () => undefined,
    createMultipartUpload: async () => ({
      uploadPart: async (partNumber, part) => {
        parts[partNumber - 1] = part;
        return { partNumber, etag: String(partNumber) };
      },
      complete: async (uploaded) =>
        void done.push(uploaded.map((part) => part.etag).join()),
      abort: async () => void done.push("aborted"),
    }),
  };
  return { bucket, parts, done };
};

async function* noise(chunks: number) {
  for (let i = 0; i < chunks; i += 1) yield `${Math.random()} é\n`;
}

it("uploads equal parts, except the last, that add up to the text", async () => {
  const { bucket, parts, done } = openBucket();
  const text: string[] = [];
  const source = async function* () {
    for await (const chunk of noise(500)) {
      text.push(chunk);
      yield chunk;
    }
  };
  await uploadCompressed(bucket, "file", source(), 1_000);

  expect(parts.length).toBeGreaterThan(2);
  expect(parts.slice(0, -1).every((part) => part.length === 1_000)).toBe(true);
  expect(gunzipSync(Buffer.concat(parts)).toString()).toBe(text.join(""));
  expect(done).toEqual([parts.map((_, index) => index + 1).join()]);
});

it("gives up on the file when a part can't be saved", async () => {
  const { bucket, done } = openBucket();
  const failing: BackupBucket = {
    ...bucket,
    createMultipartUpload: async (key) => ({
      ...(await bucket.createMultipartUpload(key)),
      uploadPart: async () => {
        throw new Error("Storage is full");
      },
    }),
  };

  await expect(
    uploadCompressed(failing, "file", noise(5_000), 1_000),
  ).rejects.toThrow("Storage is full");
  expect(done).toEqual(["aborted"]);
});
