import { AsyncLocalStorage } from "node:async_hooks";

type Level = "info" | "warn" | "error";
type Entry = Record<string, unknown>;
export type WriteEntry = (level: Level, entry: Entry) => void;

type Handler<Env, Context> = {
  fetch: (request: Request, env: Env, context: Context) => Promise<Response>;
};

const LEVELS = {
  debug: "info",
  log: "info",
  info: "info",
  warn: "warn",
  error: "error",
} as const satisfies Record<string, Level>;

const REDACTED = "[redacted]";
const EMAIL = /[^\s@"'<>(),;:/]+@[^\s@"'<>(),;:/]+/g;
const LONG_WORD = /[\w-]{20,}/g;
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

const currentDetails = new AsyncLocalStorage<Entry>();

/** Keys and tokens are long and mix in digits. Ids and readable names stay. */
const looksSecret = (word: string): boolean =>
  !UUID.test(word) &&
  /\d/.test(word) &&
  (/[A-Z]/.test(word) || !word.includes("-"));

const redact = (text: string): string =>
  text
    .replace(EMAIL, REDACTED)
    .replace(LONG_WORD, (word) => (looksSecret(word) ? REDACTED : word));

const redactSegment = (segment: string): string => {
  try {
    return redact(decodeURIComponent(segment)) === decodeURIComponent(segment)
      ? segment
      : REDACTED;
  } catch {
    return REDACTED;
  }
};

/** The path only, because query strings can hold searches, emails and tokens. */
const pageOf = (request: Request): string =>
  new URL(request.url).pathname.split("/").map(redactSegment).join("/");

/**
 * Leaves out the message, because it can quote what someone typed. A failed
 * database query, for example, lists its values.
 */
const describeErrors = (error: Error): Entry[] => {
  const seen = new Set<Error>();
  let next: unknown = error;
  while (next instanceof Error && !seen.has(next)) {
    seen.add(next);
    next = next.cause;
  }

  return [...seen].map((item) => ({
    type: item.name,
    ...("digest" in item && { digest: String(item.digest) }),
    at: (item.stack ?? "")
      .split("\n")
      .filter((line) => /^\s+at .+:\d+:\d+\)?$/.test(line))
      .slice(0, 10)
      .map((line) => line.trim()),
  }));
};

const describe = (values: unknown[]): Entry => {
  const errors = values.filter((value) => value instanceof Error);
  const text = values
    .filter((value) => !(value instanceof Error))
    .map((value) =>
      typeof value === "object" && value !== null
        ? "[object left out]"
        : redact(String(value)),
    )
    .join(" ");

  return {
    ...(text && { message: text }),
    ...(errors.length > 0 && { errors: errors.flatMap(describeErrors) }),
  };
};

/**
 * Makes everything written to this console safe to keep, including what Next.js
 * writes. Text loses emails and keys, errors lose their messages, and objects
 * are left out. Returns a way to write entries that are already safe.
 */
export const logSafely = (target: Console): WriteEntry => {
  const original = {
    info: target.log.bind(target),
    warn: target.warn.bind(target),
    error: target.error.bind(target),
  };

  const writeEntry: WriteEntry = (level, entry) =>
    original[level](
      JSON.stringify({ level, time: new Date().toISOString(), ...entry }),
    );

  for (const [method, level] of Object.entries(LEVELS)) {
    target[method as keyof typeof LEVELS] = (...values: unknown[]) =>
      writeEntry(level, { ...currentDetails.getStore(), ...describe(values) });
  }

  return writeEntry;
};

/** Marks everything logged during some work, such as with the job's name. */
export const withLogDetails = <Result>(
  details: Entry,
  work: () => Result,
): Result => currentDetails.run(details, work);

/** Logs each request, and marks everything logged during it with its page. */
export const withRequestLog = <Env, Context>(
  handler: Handler<Env, Context>,
  writeEntry: WriteEntry,
): Handler<Env, Context> => ({
  fetch: (request, env, context) => {
    const details = {
      requestId: request.headers.get("cf-ray") ?? crypto.randomUUID(),
      method: request.method,
      page: pageOf(request),
    };

    return withLogDetails(details, async () => {
      const startedAt = Date.now();
      const response = await handler
        .fetch(request, env, context)
        .catch((error: unknown) => {
          writeEntry("error", { ...details, ...describe([error]) });
          return new Response("Something went wrong.", { status: 500 });
        });

      writeEntry(response.status >= 500 ? "error" : "info", {
        event: "request",
        ...details,
        status: response.status,
        durationMs: Date.now() - startedAt,
      });
      return response;
    });
  },
});
