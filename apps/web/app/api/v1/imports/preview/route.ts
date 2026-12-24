import { listPrintingsWithNumbers, listSets } from "@poniglif/db";
import { getDb } from "../../../../../server/db";
import {
  type ImportPreview,
  importPreview,
  matchRows,
  usualCardNumber,
} from "../../../../../server/import-rules";
import {
  answer,
  forCollector,
  readBody,
} from "../../../../../server/purchase-api";

/** POST /api/v1/imports/preview finds the card for each row. Saves nothing. */
export const POST = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { data, refusal } = await readBody(request, importPreview);
    if (refusal) return refusal;

    const numbers = data.rows.flatMap(({ cardNumber }) => [
      cardNumber,
      usualCardNumber(cardNumber) ?? cardNumber,
    ]);
    const [printings, sets, importedAt] = await Promise.all([
      listPrintingsWithNumbers(getDb(), [...new Set(numbers)]),
      listSets(getDb()),
      collection.findLastImport(data.fingerprint),
    ]);

    const rows = matchRows(data.rows, { printings, sets });
    const matched = new Set(
      rows.map((row) => ("printingId" in row ? row.printingId : undefined)),
    );
    return answer({
      importedAt: importedAt?.toISOString() ?? null,
      rows,
      printings: printings.filter(({ id }) => matched.has(id)),
    } satisfies ImportPreview);
  });
