import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  ProviderError,
  ProviderLimitError,
  createAskProvider,
} from "./provider-request";

const KEY = "only-for-this-test";

const askWith = (
  respond: () => Response | Promise<Response>,
  beforeRequest?: () => Promise<void>,
) => {
  const send = vi.fn<typeof fetch>(async () => respond());
  const ask = createAskProvider({
    provider: "example",
    baseUrl: "https://provider.test",
    apiKey: KEY,
    fetch: send,
    beforeRequest,
  });
  return {
    send,
    ask: () => ask("/v1/cards", { set: "A & B", limit: 2 }, z.string()),
  };
};

const errorFrom = (work: Promise<unknown>) =>
  work.then(
    () => undefined,
    (error: ProviderError) => error,
  );

describe("asking a provider", () => {
  it("sends the key in a header, never in the address", async () => {
    const { ask, send } = askWith(() => Response.json("fine"));

    expect(await ask()).toBe("fine");

    const [url, options] = send.mock.calls[0]!;
    expect(String(url)).toBe(
      "https://provider.test/v1/cards?set=A+%26+B&limit=2",
    );
    expect(new Headers(options?.headers).get("x-api-key")).toBe(KEY);
    expect(options?.redirect).toBe("manual");
  });

  it("says what it is, and can send JSON", async () => {
    const send = vi.fn<typeof fetch>(async () => Response.json("fine"));
    const ask = createAskProvider({
      provider: "example",
      baseUrl: "https://provider.test",
      apiKey: KEY,
      fetch: send,
    });

    await ask("/v1/lookup", {}, z.string(), { ids: ["one"] });

    const [, options] = send.mock.calls[0]!;
    const headers = new Headers(options?.headers);
    expect(options).toMatchObject({ method: "POST", body: '{"ids":["one"]}' });
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("user-agent")).toBeTruthy();
  });

  it("says how long to wait at a limit", async () => {
    const { ask } = askWith(
      () =>
        new Response("slow down", {
          status: 429,
          headers: { "retry-after": "90" },
        }),
    );

    const error = await errorFrom(ask());

    expect(error).toBeInstanceOf(ProviderLimitError);
    expect(error?.retryAfterSeconds).toBe(90);
  });

  it("understands a wait that ends at a date", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-24T10:00:00Z") });
    const { ask } = askWith(
      () =>
        new Response(null, {
          status: 503,
          headers: { "retry-after": "Thu, 24 Dec 2026 10:01:00 GMT" },
        }),
    );

    expect((await errorFrom(ask()))?.retryAfterSeconds).toBe(60);
    vi.useRealTimers();
  });

  it.each([
    ["refuses", () => new Response(KEY, { status: 401 })],
    ["redirects", () => Response.redirect("https://elsewhere.test")],
    ["sends something else", () => Response.json({ secret: KEY })],
    ["doesn't send JSON", () => new Response("<html>")],
    ["doesn't answer", () => Promise.reject(new TypeError(KEY))],
  ])("fails without repeating anything when it %s", async (_, respond) => {
    const error = await errorFrom(askWith(respond).ask());

    expect(error).toBeInstanceOf(ProviderError);
    expect(error?.message).toContain("example");
    expect(error?.message).not.toContain(KEY);
  });

  it("doesn't repeat the names in an unexpected answer", async () => {
    const ask = createAskProvider({
      provider: "example",
      baseUrl: "https://provider.test",
      apiKey: KEY,
      fetch: async () => Response.json({ "private-name": "text" }),
    });

    const error = await errorFrom(
      ask("/v1/cards", {}, z.record(z.string(), z.number())),
    );

    expect(error).toBeInstanceOf(ProviderError);
    expect(error?.message).not.toContain("private-name");
  });

  it("sends nothing when the budget says no", async () => {
    const { ask, send } = askWith(
      () => Response.json("fine"),
      () => Promise.reject(new ProviderLimitError("the budget is used up")),
    );

    expect(await errorFrom(ask())).toBeInstanceOf(ProviderLimitError);
    expect(send).not.toHaveBeenCalled();
  });
});
