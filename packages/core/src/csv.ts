export class UnclosedQuoteError extends Error {
  constructor(
    /** Counts from 1, like a spreadsheet does. */
    readonly row: number,
  ) {
    super(`A quote opened in row ${row} is never closed.`);
  }
}

const SEPARATORS = [",", ";", "\t"];

/** Spreadsheets use a semicolon where the comma is for decimals. */
const separatorOf = (text: string): string => {
  const [line] = /^[^\r\n]*/.exec(text.trimStart())!;
  const firstLine = line.replaceAll(/"[^"]*"/g, "");
  const count = (separator: string) => firstLine.split(separator).length;
  return SEPARATORS.reduce((best, next) =>
    count(next) > count(best) ? next : best,
  );
};

/**
 * Splits the text of a CSV file into rows of trimmed fields. Empty lines stay
 * in, so a row's place is its row number in a spreadsheet.
 */
export const parseCsv = (text: string): string[][] => {
  const separator = separatorOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let isQuoted = false;
  let quoteRow = 0;

  const endField = () => {
    row.push(field.trim());
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let at = 0; at < text.length; at++) {
    const character = text[at]!;
    if (isQuoted) {
      if (character !== '"') field += character;
      else if (text[at + 1] === '"') {
        field += '"';
        at++;
      } else isQuoted = false;
    } else if (character === '"' && !field.trim()) {
      field = "";
      isQuoted = true;
      quoteRow = rows.length + 1;
    } else if (character === separator) endField();
    else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[at + 1] === "\n") at++;
      endRow();
    } else field += character;
  }

  if (isQuoted) throw new UnclosedQuoteError(quoteRow);
  if (field || row.length > 0) endRow();
  return rows;
};
