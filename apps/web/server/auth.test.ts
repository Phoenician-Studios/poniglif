import {
  type Database,
  account,
  rateLimit,
  session,
  user,
  verification,
} from "@poniglif/db";
import { openEmptyDatabase } from "@poniglif/db/testing";
import { eq } from "drizzle-orm";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { type Auth, createAuth } from "./auth";
import { EmailNotSent, type EmailMessage } from "./email/email";
import type { Settings } from "./settings";

const APP = "https://cards.example.com";
const EMAIL = "mika@example.com";
const PASSWORD = "correct horse battery";
const HUMAN = "a person";

const settings: Settings = {
  appUrl: APP,
  authSecret: "test-secret-".repeat(4),
  turnstile: { siteKey: "site", secretKey: "secret" },
  google: { clientId: "google-id", clientSecret: "google-secret" },
};

let db: Database;
let close: () => Promise<void>;
let auth: Auth;
let sent: { to: string; message: EmailMessage }[];
let emailWorks: boolean;
let later: Promise<unknown>[];

/** A browser: it keeps its cookies, and has its own address. */
const openBrowser = (ip = "192.0.2.1") => {
  const cookies = new Map<string, string>();

  const send = async (path: string, init: RequestInit = {}) => {
    const response = await auth.handler(
      new Request(`${APP}/api/auth${path}`, {
        ...init,
        headers: {
          origin: APP,
          "cf-connecting-ip": ip,
          "x-captcha-response": HUMAN,
          cookie: [...cookies].map((pair) => pair.join("=")).join("; "),
          ...init.headers,
        },
      }),
    );
    for (const line of response.headers.getSetCookie()) {
      const [name = "", value = ""] = line.split(";")[0]!.split(/=(.*)/s);
      if (value) cookies.set(name, value);
      else cookies.delete(name);
    }
    await Promise.all(later);
    return response;
  };

  return {
    get: (path: string) => send(path),
    post: (path: string, body: object = {}, headers: HeadersInit = {}) =>
      send(path, {
        method: "POST",
        body: JSON.stringify(body),
        headers: { "content-type": "application/json", ...headers },
      }),
    signedInAs: async () => {
      const found = await auth.api.getSession({
        headers: new Headers({
          cookie: [...cookies].map((pair) => pair.join("=")).join("; "),
        }),
      });
      return found?.user.email;
    },
  };
};
type Browser = ReturnType<typeof openBrowser>;

const codeOf = async (response: Response) =>
  ((await response.json()) as { code?: string }).code;

const signUp = (browser: Browser, email = EMAIL, password = PASSWORD) =>
  browser.post("/sign-up/email", { email, password, name: "" });
const signIn = (browser: Browser, email = EMAIL, password = PASSWORD) =>
  browser.post("/sign-in/email", { email, password });

const latestLink = (): URL => {
  const link = /href="([^"]+)"/.exec(sent.at(-1)!.message.html)![1]!;
  return new URL(link.replaceAll("&amp;", "&"));
};
const latestToken = () => latestLink().searchParams.get("token")!;

const confirm = (browser: Browser, token = latestToken()) =>
  browser.post("/confirm-email", { token });

const createCollector = async (email = EMAIL) => {
  const browser = openBrowser();
  await signUp(browser, email);
  await confirm(browser);
  return browser;
};

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
}, 60_000);

afterAll(async () => {
  await close?.();
});

beforeEach(async () => {
  await db.batch([
    db.delete(user),
    db.delete(verification),
    db.delete(rateLimit),
  ]);
  sent = [];
  later = [];
  emailWorks = true;
  auth = createAuth({
    db,
    settings,
    isHuman: async (answer) => answer === HUMAN,
    runLater: (work) => void later.push(work),
    sendEmail: async (to, message) => {
      if (!emailWorks) throw new EmailNotSent("Plunk answered 500");
      sent.push({ to, message });
    },
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("signing up with an email and password", () => {
  it("needs the emailed link before the collector can sign in", async () => {
    const browser = openBrowser();
    expect((await signUp(browser)).status).toBe(200);
    expect(await browser.signedInAs()).toBeUndefined();

    const early = await signIn(browser);
    expect(early.status).toBe(403);
    expect(await codeOf(early)).toBe("EMAIL_NOT_VERIFIED");

    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe(EMAIL);
    expect((await confirm(browser)).status).toBe(200);
    expect(await browser.signedInAs()).toBe(EMAIL);
    expect((await signIn(openBrowser())).status).toBe(200);
  });

  it("keeps the link's secret out of the path, which logs keep", async () => {
    await signUp(openBrowser());

    expect(latestLink().origin).toBe(APP);
    expect(latestLink().pathname).toBe("/confirm-email");
    const [saved] = await db.select().from(verification);
    expect(saved!.identifier).not.toContain(latestToken());
  });

  it("refuses a password shorter than 8 characters", async () => {
    const response = await signUp(openBrowser(), EMAIL, "1234567");

    expect(await codeOf(response)).toBe("PASSWORD_TOO_SHORT");
    expect(await db.$count(user)).toBe(0);
  });

  it("doesn't show whether an address already has an account", async () => {
    await createCollector();
    const taken = await signUp(openBrowser(), EMAIL, "another password");
    const free = await signUp(openBrowser(), "new@example.com");
    const shape = async (response: Response) => {
      const { user: shown } = (await response.json()) as { user: object };
      return [response.status, Object.keys(shown).sort()];
    };

    expect(await shape(taken)).toEqual(await shape(free));
    expect((await signIn(openBrowser())).status).toBe(200);
  });

  it("lets the owner of an address replace a sign-up nobody confirmed", async () => {
    await signUp(openBrowser(), EMAIL, "a stranger's password");
    const strangersLink = latestToken();
    const owner = openBrowser();
    await signUp(owner);

    expect((await confirm(openBrowser(), strangersLink)).status).toBe(400);
    expect((await confirm(owner)).status).toBe(200);
    const stranger = await signIn(
      openBrowser(),
      EMAIL,
      "a stranger's password",
    );
    expect(stranger.status).toBe(401);
  });
});

describe("the link that confirms an address", () => {
  it("works only once", async () => {
    await signUp(openBrowser());
    const token = latestToken();
    const [first, second] = [openBrowser(), openBrowser()];

    expect((await confirm(first, token)).status).toBe(200);
    expect(await codeOf(await confirm(second, token))).toBe("INVALID_TOKEN");
    expect(await second.signedInAs()).toBeUndefined();
  });

  it("stops working after an hour", async () => {
    await signUp(openBrowser());
    vi.useFakeTimers({ now: Date.now() + 61 * 60_000, toFake: ["Date"] });

    expect((await confirm(openBrowser())).status).toBe(400);
  });

  it("can be sent again", async () => {
    const browser = openBrowser();
    await signUp(browser);
    const again = await browser.post("/send-verification-email", {
      email: EMAIL,
    });

    expect(again.status).toBe(200);
    expect(sent).toHaveLength(2);
    expect((await confirm(browser)).status).toBe(200);
  });

  it("isn't sent to an address without an account, and doesn't say so", async () => {
    const response = await openBrowser().post("/send-verification-email", {
      email: "nobody@example.com",
    });

    expect(response.status).toBe(200);
    expect(sent).toEqual([]);
  });

  it("can't be replaced by Better Auth's own, which works many times", async () => {
    expect((await openBrowser().get("/verify-email?token=x")).status).toBe(404);
  });
});

describe("signing in", () => {
  it("gives the same answer for a wrong password and an unknown address", async () => {
    await createCollector();
    const wrong = await signIn(openBrowser(), EMAIL, "wrong password");
    const unknown = await signIn(openBrowser(), "nobody@example.com");

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  it("lasts 7 days, in a cookie that scripts can't read", async () => {
    await createCollector();
    const [cookie] = (await signIn(openBrowser())).headers.getSetCookie();

    expect(cookie).toMatch(/^__Secure-/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain(`Max-Age=${7 * 24 * 60 * 60}`);
  });

  it("doesn't keep where or how someone signed in", async () => {
    await createCollector();

    expect(await db.select().from(session)).toMatchObject([
      { ipAddress: null, userAgent: null },
    ]);
  });

  it("ends when the collector signs out", async () => {
    const browser = await createCollector();
    await browser.post("/sign-out");

    expect(await browser.signedInAs()).toBeUndefined();
    expect(await db.$count(session)).toBe(0);
  });
});

describe("resetting a password", () => {
  const askForReset = (browser: Browser, email = EMAIL) =>
    browser.post("/request-password-reset", { email });
  const choose = (browser: Browser, newPassword: string, token: string) =>
    browser.post("/reset-password", { newPassword, token });

  it("lets a collector back in, and signs out everywhere else", async () => {
    const oldBrowser = await createCollector();
    const browser = openBrowser();
    await askForReset(browser);
    expect(latestLink().pathname).toBe("/choose-password");

    const chosen = await choose(browser, "a new password", latestToken());
    expect(chosen.status).toBe(200);
    expect(await oldBrowser.signedInAs()).toBeUndefined();
    expect((await signIn(browser)).status).toBe(401);
    expect((await signIn(browser, EMAIL, "a new password")).status).toBe(200);
  });

  it("gives the same answer whether or not the address has an account", async () => {
    await createCollector();
    sent = [];
    const known = await askForReset(openBrowser());
    const unknown = await askForReset(openBrowser(), "nobody@example.com");

    expect(known.status).toBe(unknown.status);
    expect(await known.json()).toEqual(await unknown.json());
    expect(sent.map(({ to }) => to)).toEqual([EMAIL]);
  });

  it("uses links that work once, and only the ones not yet used", async () => {
    await createCollector();
    const browser = openBrowser();
    await askForReset(browser);
    const older = latestToken();
    await askForReset(browser);
    const newer = latestToken();

    expect((await choose(browser, "a new password", newer)).status).toBe(200);
    for (const token of [newer, older]) {
      const again = await choose(browser, "stolen password", token);
      expect(await codeOf(again)).toBe("INVALID_TOKEN");
    }
  });

  it("uses links that stop working after an hour", async () => {
    await createCollector();
    await askForReset(openBrowser());
    vi.useFakeTimers({ now: Date.now() + 61 * 60_000, toFake: ["Date"] });

    const late = await choose(openBrowser(), "a new password", latestToken());
    expect(await codeOf(late)).toBe("INVALID_TOKEN");
  });

  it("also confirms the address, because the link was opened there", async () => {
    await signUp(openBrowser());
    await askForReset(openBrowser());
    await choose(openBrowser(), "a new password", latestToken());

    const signedIn = await signIn(openBrowser(), EMAIL, "a new password");
    expect(signedIn.status).toBe(200);
  });
});

describe("when an email can't be sent", () => {
  it("logs it without the address or the link", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await createCollector();
    emailWorks = false;
    await openBrowser().post("/request-password-reset", { email: EMAIL });
    await signUp(openBrowser(), "new@example.com");

    const written = JSON.stringify(
      log.mock.calls.map((values) => values.map(String)),
    );
    expect(written).toContain("Email not sent: Plunk answered 500");
    expect(written).not.toContain("@example.com");
    expect(written).not.toContain("token=");
  });

  it("says so when a collector asks for the link again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await signUp(openBrowser());
    emailWorks = false;
    const response = await openBrowser().post("/send-verification-email", {
      email: EMAIL,
    });

    expect(response.status).toBe(503);
    expect(await codeOf(response)).toBe("EMAIL_NOT_SENT");
  });
});

describe("protection against bots and guessing", () => {
  const forms: [string, object][] = [
    ["/sign-up/email", { email: EMAIL, password: PASSWORD, name: "" }],
    ["/sign-in/email", { email: EMAIL, password: PASSWORD }],
    ["/request-password-reset", { email: EMAIL }],
    ["/send-verification-email", { email: EMAIL }],
  ];

  it.each(forms)("needs a passed bot check on %s", async (path, body) => {
    for (const answer of ["", "a bot"]) {
      const response = await openBrowser().post(path, body, {
        "x-captcha-response": answer,
      });
      expect(response.status).toBe(403);
      expect(await codeOf(response)).toBe("BOT_CHECK_FAILED");
    }
    expect(await db.$count(user)).toBe(0);
    expect(sent).toEqual([]);
  });

  it.each(forms)("limits how often %s can be tried", async (path, body) => {
    const tryAgain = (ip: string) => openBrowser(ip).post(path, body);
    const answers = [];
    for (let tries = 0; tries < 11; tries += 1) {
      // A failed bot check is quick, and still counts as a try.
      const response = await openBrowser("192.0.2.7").post(path, body, {
        "x-captcha-response": "a bot",
      });
      answers.push(response.status);
    }

    expect(answers[0]).toBe(403);
    expect(answers.at(-1)).toBe(429);
    expect((await tryAgain("192.0.2.8")).status).not.toBe(429);
  });

  it("refuses requests that another site makes for the collector", async () => {
    const browser = await createCollector();
    const response = await browser.post(
      "/delete-user",
      {},
      { origin: "https://evil.example.com" },
    );

    expect(response.status).toBe(403);
    expect(await db.$count(user)).toBe(1);
  });
});

describe("deleting an account", () => {
  it("removes the collector and every way to sign in", async () => {
    const browser = await createCollector();
    const other = await createCollector("other@example.com");
    expect((await browser.post("/delete-user")).status).toBe(200);

    expect(await browser.signedInAs()).toBeUndefined();
    expect(await db.$count(user, eq(user.email, EMAIL))).toBe(0);
    expect(await db.$count(account)).toBe(1);
    expect(await db.$count(session)).toBe(1);
    expect(await other.signedInAs()).toBe("other@example.com");
  });

  it("asks to sign in again after a day", async () => {
    const browser = await createCollector();
    vi.useFakeTimers({ now: Date.now() + 25 * 3_600_000, toFake: ["Date"] });

    expect(await codeOf(await browser.post("/delete-user"))).toBe(
      "SESSION_EXPIRED",
    );
    expect(await db.$count(user)).toBe(1);
  });

  it("needs a signed-in collector", async () => {
    await createCollector();

    expect((await openBrowser().post("/delete-user")).status).toBe(401);
    expect(await db.$count(user)).toBe(1);
  });
});

describe("Google", () => {
  /** Stands in for Google, which answers with who signed in there. */
  const answerAsGoogle = (profile: object) => {
    const encode = (value: object) =>
      Buffer.from(JSON.stringify(value)).toString("base64url");
    vi.stubGlobal("fetch", async () =>
      Response.json({
        access_token: "google-access-token",
        refresh_token: "google-refresh-token",
        id_token: `${encode({ alg: "RS256" })}.${encode({
          sub: "google-123",
          email: EMAIL,
          email_verified: true,
          name: "Mika",
          picture: "https://example.com/mika.png",
          ...profile,
        })}.signature`,
        token_type: "Bearer",
        expires_in: 3600,
      }),
    );
  };

  /** Goes to Google and back, and gives the page the browser ends up on. */
  const useGoogle = async (browser: Browser, start = "/sign-in/social") => {
    const response = await browser.post(start, {
      provider: "google",
      callbackURL: "/collection",
      errorCallbackURL: "/google",
    });
    const { url } = (await response.json()) as { url: string };
    const google = new URL(url);
    expect(google.hostname).toBe("accounts.google.com");
    expect(google.searchParams.get("redirect_uri")).toBe(
      `${APP}/api/auth/callback/google`,
    );
    const state = google.searchParams.get("state")!;
    const back = await browser.get(`/callback/google?code=abc&state=${state}`);
    const page = new URL(back.headers.get("location")!, APP);
    return page.pathname + page.search.replace(/&error_description=.*/, "");
  };

  it("creates an account that needs no confirmation", async () => {
    answerAsGoogle({});
    const browser = openBrowser();

    expect(await useGoogle(browser)).toBe("/collection");
    expect(await browser.signedInAs()).toBe(EMAIL);
    expect(await useGoogle(openBrowser())).toBe("/collection");
    expect(await db.$count(user)).toBe(1);
  });

  it("keeps nothing from Google except the email and who it is", async () => {
    answerAsGoogle({});
    await useGoogle(openBrowser());

    const everything = JSON.stringify([
      await db.select().from(user),
      await db.select().from(account),
    ]);
    expect(everything).toContain(EMAIL);
    expect(everything).not.toMatch(/Mika|mika\.png|google-access|refresh-tok/);
  });

  it("doesn't merge with a password account unless its owner connects it", async () => {
    const owner = await createCollector();
    answerAsGoogle({});
    const visitor = openBrowser();

    expect(await useGoogle(visitor)).toBe("/google?error=account_not_linked");
    expect(await visitor.signedInAs()).toBeUndefined();

    expect(await useGoogle(owner, "/link-social")).toBe("/collection");
    expect(await useGoogle(visitor)).toBe("/collection");
    expect(await visitor.signedInAs()).toBe(EMAIL);
  });

  it("replaces a sign-up that nobody confirmed", async () => {
    await signUp(openBrowser(), EMAIL, "a stranger's password");
    answerAsGoogle({});

    expect(await useGoogle(openBrowser())).toBe("/collection");
    const stranger = await signIn(
      openBrowser(),
      EMAIL,
      "a stranger's password",
    );
    expect(stranger.status).toBe(401);
  });

  it("refuses an address Google hasn't confirmed", async () => {
    answerAsGoogle({ email_verified: false });

    expect(await useGoogle(openBrowser())).toContain("error=");
    expect(await db.$count(user)).toBe(0);
  });

  it("is off without its keys", async () => {
    auth = createAuth({
      db,
      settings: { ...settings, google: undefined },
      isHuman: async () => true,
      runLater: () => {},
      sendEmail: async () => {},
    });
    const response = await openBrowser().post("/sign-in/social", {
      provider: "google",
    });

    expect(response.status).toBe(404);
  });
});
