import { describe, expect, it } from "vitest";
import { UnclosedQuoteError, parseCsv } from "./csv";

describe("reading a CSV file", () => {
  it("splits rows and trims fields", () => {
    expect(parseCsv("a,b\r\n 1 ,2\n3,\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
      ["3", ""],
    ]);
  });

  it("keeps separators, quotes and line breaks inside quotes", () => {
    expect(parseCsv('a,b\n"1,5","say ""hi""\nthere"')).toEqual([
      ["a", "b"],
      ["1,5", 'say "hi"\nthere'],
    ]);
  });

  it("treats a quote in the middle of a field as an ordinary character", () => {
    expect(parseCsv('a\n5" box')).toEqual([["a"], ['5" box']]);
  });

  it.each([";", "\t"])("takes %j between fields", (separator) => {
    expect(parseCsv(`a${separator}"b,c,d"\n1${separator}2,50`)).toEqual([
      ["a", "b,c,d"],
      ["1", "2,50"],
    ]);
  });

  it("finds the separator below empty lines at the top", () => {
    expect(parseCsv("\n  \r\na;b\n1;2")).toEqual([
      [""],
      [""],
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps empty lines, so rows count like in a spreadsheet", () => {
    expect(parseCsv("a\n\n1")).toEqual([["a"], [""], ["1"]]);
    expect(parseCsv("")).toEqual([]);
  });

  it("refuses a quote that never closes instead of losing the rows after it", () => {
    expect(() => parseCsv('a,b\n1,2\n"3,4\n5,6')).toThrow(
      new UnclosedQuoteError(3),
    );
  });
});
