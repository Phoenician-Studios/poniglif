import { describe, expect, it } from "vitest";
import { decodeText, fileProblem, openFile } from "./open-file";

const TEXT = "Card number,Copies,Name\nTS01-001,1,Café";
const file = (content: BlobPart, name = "cards.csv") =>
  new File([content], name);

describe("opening a file", () => {
  it("reads text however the spreadsheet saved it", () => {
    const utf8 = new TextEncoder().encode(`\uFEFF${TEXT}`);
    const utf16 = new Uint8Array(new Uint16Array([0xfeff, 0x43, 0xe9]).buffer);
    const windows = Uint8Array.from([0x43, 0xe9]);

    expect(decodeText(utf8)).toBe(TEXT);
    expect(decodeText(utf16)).toBe("Cé");
    expect(decodeText(windows)).toBe("Cé");
  });

  it("knows the same contents under another name", async () => {
    const first = await openFile(file(TEXT));
    const renamed = await openFile(file(TEXT, "copy.csv"));
    const changed = await openFile(file(`${TEXT}!`));

    expect(first.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(renamed.fingerprint).toBe(first.fingerprint);
    expect(changed.fingerprint).not.toBe(first.fingerprint);
    expect(first.contents).toMatchObject({ rows: [{ name: "Café" }] });
  });

  it("explains which files can't be used", () => {
    expect(fileProblem(undefined)).toBe("Choose a file first.");
    expect(fileProblem(file(TEXT, "cards.xlsx"))).toContain("isn’t a CSV file");
    expect(fileProblem(file(""))).toBe("This file is empty.");
    expect(fileProblem(file(new Uint8Array(5_000_001)))).toContain("5 MB");
    expect(fileProblem(file(TEXT, "CARDS.CSV"))).toBeUndefined();
  });
});
