import type { z } from "zod";

/**
 * A provider refused, failed or sent something we don't understand. The message
 * never holds the answer or the key, so it's safe to log.
 */
export class ProviderError extends Error {
  override name = "ProviderError";

  constructor(
    message: string,
    /** How long the provider asked us to wait, if it did. */
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

/** The provider's limit is reached. Trying again later works. */
export class ProviderLimitError extends ProviderError {
  override name = "ProviderLimitError";
}

type ProviderSettings = {
  /** For error messages, such as "tcgpriceapi". */
  provider: string;
  baseUrl: string;
  apiKey: string;
  /** Runs before each request, and throws to stop it, such as at a budget. */
  beforeRequest?: () => Promise<void>;
  fetch?: typeof fetch;
};

type Query = Record<string, string | number>;

export type AskProvider = <Schema extends z.ZodType>(
  path: string,
  query: Query,
  schema: Schema,
  /** Sent as JSON. Without it, this is a plain read. */
  body?: unknown,
) => Promise<z.output<Schema>>;

const TIMEOUT_MS = 30_000;

const USER_AGENT = "card-price-client/1.0";

/** The header holds seconds or a date. */
const readRetryAfter = (response: Response): number | undefined => {
  const header = response.headers.get("retry-after");
  if (!header) return undefined;

  const seconds = Number(header);
  const wait = Number.isNaN(seconds)
    ? (Date.parse(header) - Date.now()) / 1000
    : seconds;
  return Number.isFinite(wait) ? Math.max(0, Math.ceil(wait)) : undefined;
};

/** Gives a function that gets JSON from a provider and checks its shape. */
export const createAskProvider =
  ({
    provider,
    baseUrl,
    apiKey,
    beforeRequest,
    fetch: send = fetch,
  }: ProviderSettings): AskProvider =>
  async (path, query, schema, body) => {
    await beforeRequest?.();

    const url = new URL(path, baseUrl);
    for (const [name, value] of Object.entries(query)) {
      url.searchParams.set(name, String(value));
    }

    const response = await send(url, {
      method: body === undefined ? "GET" : "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        "x-api-key": apiKey,
        accept: "application/json",
        ...(body !== undefined && { "content-type": "application/json" }),
        // Workers send none by themselves, and CompsAPI refuses that.
        "user-agent": USER_AGENT,
      },
      // A redirect could send the key to someone else.
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => {
      throw new ProviderError(`${provider} didn't answer`);
    });

    if (response.status === 429) {
      throw new ProviderLimitError(
        `${provider} is at its limit`,
        readRetryAfter(response),
      );
    }
    if (!response.ok) {
      throw new ProviderError(
        `${provider} answered ${response.status}`,
        readRetryAfter(response),
      );
    }

    const answer = schema.safeParse(
      await response.json().catch(() => undefined),
    );
    if (!answer.success) {
      // Not even where it went wrong, because that can quote the answer's keys.
      throw new ProviderError(`${provider} sent an unexpected answer`);
    }
    return answer.data;
  };
