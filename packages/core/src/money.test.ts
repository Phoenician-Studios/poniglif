import { describe, expect, it } from "vitest";
import { formatUsd } from "./money";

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
