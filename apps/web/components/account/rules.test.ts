import { describe, expect, it } from "vitest";
import {
  checkEmail,
  checkNewPassword,
  checkPassword,
  safeReturnTo,
} from "./rules";

describe("the forms", () => {
  it("say what is wrong with an email", () => {
    expect(checkEmail("")).toBe("Enter your email.");
    expect(checkEmail("mika@")).toBe(
      "Enter a full email address, like name@example.com.",
    );
    expect(checkEmail("mika@example.com")).toBeUndefined();
  });

  it("say what is wrong with a password", () => {
    expect(checkPassword("")).toBe("Enter a password.");
    expect(checkPassword("short")).toBeUndefined();
    expect(checkNewPassword("1234567")).toBe("Use at least 8 characters.");
    expect(checkNewPassword("x".repeat(129))).toBe(
      "Use 128 characters or fewer.",
    );
    expect(checkNewPassword("12345678")).toBeUndefined();
  });
});

describe("the page to open after signing in", () => {
  it.each(["/account", "/search?q=luffy"])("can be %s", (path) => {
    expect(safeReturnTo(path)).toBe(path);
  });

  it.each([
    "//evil.example.com",
    "/\\evil.example.com",
    "/\t/evil.example.com",
    "https://evil.example.com",
    "javascript:alert(1)",
    undefined,
    ["/account"],
  ])("can't be %s", (path) => {
    expect(safeReturnTo(path)).toBe("/collection");
  });
});
