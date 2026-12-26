/** The parts of Cloudflare's database and storage that a backup uses. */
export type Statement = {
  bind: (...values: unknown[]) => Statement;
  all: <Row>() => Promise<{ results: Row[] }>;
};

export type BackupDatabase = {
  prepare: (sql: string) => Statement;
  batch: <Row>(statements: Statement[]) => Promise<{ results: Row[] }[]>;
};

type UploadedPart = { partNumber: number; etag: string };

export type BackupBucket = {
  get: (key: string) => Promise<{ text: () => Promise<string> } | null>;
  put: (key: string, value: string) => Promise<unknown>;
  createMultipartUpload: (key: string) => Promise<{
    uploadPart: (number: number, part: Uint8Array) => Promise<UploadedPart>;
    complete: (parts: UploadedPart[]) => Promise<unknown>;
    abort: () => Promise<void>;
  }>;
};
