import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logSafely, withRequestLog } from "./request-log";

type Entry = Record<string, unknown>;

let written: string[];
let app: Console;
let writeEntry: ReturnType<typeof logSafely>;

const entries = () => written.map((line) => JSON.parse(line) as Entry);

const visit = (
  url: string,
  respond: () => Response | Promise<Response>,
  headers: HeadersInit = {},
) =>
  withRequestLog({ fetch: async () => respond() }, writeEntry).fetch(
    new Request(url, { headers }),
    {},
    {},
  );

beforeEach(() => {
  written = [];
  const write = (line: string) => void written.push(line);
  app = { ...console, log: write, error: write, warn: write, info: write };
  writeEntry = logSafely(app);
});

afterEach(() => vi.useRealTimers());

describe("requests", () => {
  it("are logged with their time, page and result", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-24T10:00:00Z") });

    await visit("https://site.test/cards", () => new Response("ok"), {
      "cf-ray": "ray-1",
    });

    expect(entries()).toEqual([
      {
        level: "info",
        event: "request",
        time: "2026-12-24T10:00:00.000Z",
        requestId: "ray-1",
        method: "GET",
        page: "/cards",
        status: 200,
        durationMs: 0,
      },
    ]);
  });

  it("are logged as errors when the server fails", async () => {
    await visit("https://site.test/", () => new Response("", { status: 503 }));

    expect(entries()).toMatchObject([{ level: "error", status: 503 }]);
  });

  it("get their own response back", async () => {
    const response = new Response("ok");

    expect(await visit("https://site.test/", () => response)).toBe(response);
  });
});

describe("errors", () => {
  it("are logged with the page and request they came from", async () => {
    await visit(
      "https://site.test/cards/TS01-001",
      async () => {
        await Promise.resolve();
        app.error(new TypeError("broken"));
        return new Response("", { status: 500 });
      },
      { "cf-ray": "ray-2" },
    );

    const [error, request] = entries();
    expect(error).toMatchObject({
      level: "error",
      requestId: "ray-2",
      page: "/cards/TS01-001",
      errors: [{ type: "TypeError" }],
    });
    expect(error?.time).toEqual(expect.any(String));
    expect(JSON.stringify(error)).toContain("request-log.test.ts");
    expect(request).toMatchObject({ requestId: "ray-2", status: 500 });
  });

  it("include the types of their causes", () => {
    app.error(new Error("outer", { cause: new RangeError("inner") }));

    expect(entries()).toMatchObject([
      { errors: [{ type: "Error" }, { type: "RangeError" }] },
    ]);
  });

  it("don't loop forever when an error causes itself", () => {
    const error = new Error("loop");
    error.cause = error;

    app.error(error);

    expect(entries()).toHaveLength(1);
  });

  it("that nothing caught become a plain 500 page", async () => {
    const response = await visit("https://site.test/", () => {
      throw new Error("jane@example.com");
    });

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("jane");
    expect(entries()).toMatchObject([
      { errors: [{ type: "Error" }] },
      { event: "request", status: 500 },
    ]);
  });
});

describe("private details never reach the logs", () => {
  const secrets = [
    "jane@example.com",
    "hunter2",
    "sk_live_4eC39HqLyjWDarjtT1zd",
  ];
  const [email, password, key] = secrets;

  const expectNoSecrets = () => {
    expect(written).not.toHaveLength(0);
    for (const secret of secrets) {
      expect(written.join("\n")).not.toContain(secret);
      expect(written.join("\n")).not.toContain(encodeURIComponent(secret));
    }
  };

  it("from error messages and causes", () => {
    app.error(
      new Error(`Failed query\nparams: ${email},${password}`, {
        cause: new Error(`Bad key ${key}`),
      }),
    );
    expectNoSecrets();
  });

  it("from text and objects", () => {
    app.log(`Welcome ${email}, your key is ${key}`);
    app.warn({ email, password, key });
    app.info([email, password]);
    expectNoSecrets();
  });

  it("from addresses, headers and cookies", async () => {
    await visit(
      `https://site.test/reset/${key}/${encodeURIComponent(email!)}?password=${password}&email=${email}`,
      () => new Response("ok"),
      {
        authorization: `Bearer ${key}`,
        cookie: `session=${key}`,
        "cf-access-authenticated-user-email": email!,
      },
    );
    expectNoSecrets();
    expect(entries()).toMatchObject([{ page: "/reset/[redacted]/[redacted]" }]);
  });

  it("while ids and names in addresses stay readable", async () => {
    const page =
      "/printings/0b9f8a52-6f0e-4d38-9d0a-6a3c1a1f7c11/commodore-philippa-ashgrove";

    await visit(`https://site.test${page}`, () => new Response("ok"));

    expect(entries()).toMatchObject([{ page }]);
  });

  it("when an address can't be decoded", async () => {
    await visit("https://site.test/%E0%A4%A", () => new Response("ok"));

    expect(entries()).toMatchObject([{ page: "/[redacted]" }]);
  });
});
