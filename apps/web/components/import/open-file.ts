import { localToday } from "../purchases/use-purchase-form";
import { type ReadFile, readImportFile } from "./read-file";

const BIGGEST_FILE_BYTES = 5_000_000;

/** What's wrong with a file, before reading it. */
export const fileProblem = (file: File | undefined): string | undefined => {
  if (!file) return "Choose a file first.";
  if (!/\.csv$/i.test(file.name)) {
    return "This isn’t a CSV file. In your spreadsheet, choose Save as, then CSV.";
  }
  if (file.size === 0) return "This file is empty.";
  return file.size > BIGGEST_FILE_BYTES
    ? "This file is over 5 MB. Split it into smaller files."
    : undefined;
};

/** Older spreadsheets don't write UTF-8. */
export const decodeText = (bytes: Uint8Array): string => {
  const [first, second] = bytes;
  if (first === 0xff && second === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (first === 0xfe && second === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
};

/** The same for the same file, whatever its name is. */
const fingerprintOf = async (bytes: Uint8Array<ArrayBuffer>) => {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
};

/** Reads a file without sending it anywhere. */
export const openFile = async (
  file: File,
): Promise<{ contents: ReadFile; fingerprint: string }> => {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return {
    contents: readImportFile(decodeText(bytes), localToday()),
    fingerprint: await fingerprintOf(bytes),
  };
};
