import { afterEach, describe, expect, it, vi } from "vitest";
import { createBotCheck } from "./bot-check";
import { TURNSTILE_TEST_SECRET } from "./settings";

const answerWith = (answer: () => Promise<Response>) => {
  const fetch = vi.fn<typeof globalThis.fetch>(answer);
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the bot check", () => {
  const isHuman = createBotCheck("secret", "cards.example.com");

  it("sends Cloudflare the answer from the form", async () => {
    const fetch = answerWith(async () =>
      Response.json({ success: true, hostname: "cards.example.com" }),
    );

    expect(await isHuman("answer", "192.0.2.1")).toBe(true);
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toEqual({
      secret: "secret",
      response: "answer",
      remoteip: "192.0.2.1",
    });
  });

  it.each([
    ["Cloudflare refuses the answer", { success: false }],
    [
      "the answer came from another site",
      { success: true, hostname: "evil.example.com" },
    ],
  ])("fails when %s", async (_, body) => {
    answerWith(async () => Response.json(body));

    expect(await isHuman("answer")).toBe(false);
  });

  it("fails when Cloudflare can't be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    answerWith(async () => {
      throw new Error("offline");
    });

    expect(await isHuman("answer")).toBe(false);
  });

  it("needs no network with the test key, but still needs an answer", async () => {
    const fetch = answerWith(async () => Response.error());
    const isTester = createBotCheck(TURNSTILE_TEST_SECRET, "localhost");

    expect(await isTester("XXXX.DUMMY.TOKEN.XXXX")).toBe(true);
    expect(await isTester("something else")).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
