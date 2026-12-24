import { describe, expect, it } from "vitest";
import { formatSignedUsd, formatUsd, parseUsd } from "./money";

describe("formatUsd", () => {
  it.each([
    [0, "$0.00"],
    [5, "$0.05"],
    [123456, "$1,234.56"],
    [-250, "-$2.50"],
  ])("formats %i cents as %s", (cents, expected) => {
    expect(formatUsd(cents)).toBe(expected);
  });

  it.each([10.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects %d, which isn't whole cents",
    (cents) => {
      expect(() => formatUsd(cents)).toThrow(RangeError);
    },
  );
});

describe("formatSignedUsd", () => {
  it("shows a gain and a loss with their signs, and zero without one", () => {
    expect([2214, -300, 0].map(formatSignedUsd)).toEqual([
      "+$22.14",
      "−$3.00",
      "$0.00",
    ]);
  });
});

describe("parseUsd", () => {
  it.each([
    ["12.50", 1250],
    ["12.5", 1250],
    ["12", 1200],
    [".5", 50],
    ["0", 0],
    [" $1,200.99 ", 120_099],
    // 1.15 * 100 isn't exactly 115.
    ["1.15", 115],
  ])("reads %s", (text, cents) => {
    expect(parseUsd(text)).toBe(cents);
  });

  it.each([
    "",
    "$",
    ".",
    "-5",
    "12.505",
    "12,50",
    "1e3",
    "ten",
    "9".repeat(20),
  ])("doesn't guess what %s means", (text) => {
    expect(parseUsd(text)).toBeUndefined();
  });
});
