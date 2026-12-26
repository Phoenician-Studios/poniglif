import type { BackupBucket } from "./platform";

/** Storage wants equal parts of at least 5 MiB. Only the last can be smaller. */
const PART_SIZE = 8 * 1024 * 1024;

/**
 * Compresses text and saves it without holding all of it in memory. The file
 * appears once it's complete, so a failed upload never leaves half a file.
 */
export const uploadCompressed = async (
  bucket: BackupBucket,
  key: string,
  text: AsyncIterable<string>,
  partSize = PART_SIZE,
): Promise<void> => {
  const gzip = new CompressionStream("gzip");
  const writing = (async () => {
    const writer = gzip.writable.getWriter();
    const encoder = new TextEncoder();
    try {
      for await (const chunk of text) await writer.write(encoder.encode(chunk));
      await writer.close();
    } catch (error) {
      await writer.abort(error);
      throw error;
    }
  })();

  const upload = await bucket.createMultipartUpload(key);
  const save = async () => {
    const parts: Awaited<ReturnType<typeof upload.uploadPart>>[] = [];
    const uploadPart = async (part: Uint8Array) =>
      void parts.push(await upload.uploadPart(parts.length + 1, part));

    const part = new Uint8Array(partSize);
    let filled = 0;
    const reader = gzip.readable.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      let rest: Uint8Array = value;
      while (rest.length > 0) {
        const piece = rest.subarray(0, partSize - filled);
        part.set(piece, filled);
        filled += piece.length;
        rest = rest.subarray(piece.length);
        if (filled === partSize) {
          await uploadPart(part.slice());
          filled = 0;
        }
      }
    }
    if (filled > 0) await uploadPart(part.slice(0, filled));
    await upload.complete(parts);
  };

  try {
    await Promise.all([writing, save()]);
  } catch (error) {
    await upload.abort();
    throw error;
  }
};
