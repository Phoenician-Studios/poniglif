import { describe, expect, it } from "vitest";
import { TURNSTILE_TEST_SECRET, readSettings } from "./settings";

const complete = {
  APP_URL: "https://cards.example.com/",
  AUTH_SECRET: "a".repeat(32),
  TURNSTILE_SITE_KEY: "site",
  TURNSTILE_SECRET_KEY: "secret",
};

describe("the app's settings", () => {
  it("are read from the environment", () => {
    expect(readSettings(complete, "https://other.example.com")).toEqual({
      appUrl: "https://cards.example.com",
      authSecret: complete.AUTH_SECRET,
      turnstile: { siteKey: "site", secretKey: "secret" },
    });
  });

  it("name what is missing, without showing any value", () => {
    const read = () =>
      readSettings(
        { ...complete, AUTH_SECRET: "too-short", TURNSTILE_SITE_KEY: "" },
        "https://cards.example.com",
      );

    expect(read).toThrow(
      "Missing or wrong settings: AUTH_SECRET, TURNSTILE_SITE_KEY",
    );
    expect(read).not.toThrow("too-short");
  });

  it("use the address in the browser only on your own machine", () => {
    const local = { ...complete, APP_URL: undefined };

    expect(readSettings(local, "http://localhost:3000").appUrl).toBe(
      "http://localhost:3000",
    );
    expect(() => readSettings(local, "https://evil.example.com")).toThrow(
      "APP_URL",
    );
  });

  it("refuse the Turnstile test key on a real site", () => {
    expect(() =>
      readSettings(
        { ...complete, TURNSTILE_SECRET_KEY: TURNSTILE_TEST_SECRET },
        "https://cards.example.com",
      ),
    ).toThrow("test key");
  });

  it("turn Google on only with both of its keys", () => {
    const withId = { ...complete, GOOGLE_CLIENT_ID: "id" };
    const origin = "https://cards.example.com";

    expect(readSettings(withId, origin).google).toBeUndefined();
    expect(
      readSettings({ ...withId, GOOGLE_CLIENT_SECRET: "s" }, origin).google,
    ).toEqual({ clientId: "id", clientSecret: "s" });
  });
});
