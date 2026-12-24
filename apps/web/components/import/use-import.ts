"use client";

import { MOST_IMPORT_ROWS } from "@poniglif/core";
import type { CatalogPrinting } from "@poniglif/db";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { ImportPreview } from "../../server/import-rules";
import { openFresh } from "../account/request";
import { localToday } from "../purchases/use-purchase-form";
import { importHref } from "./hrefs";
import { fileProblem, openFile } from "./open-file";
import type { ReadyToMatch, RowProblem, Skipped } from "./read-file";
import { totalSkipped } from "./wording";

export type ReadyRow = { details: ReadyToMatch; printing: CatalogPrinting };

/** What we found in a file. Nothing of it is saved yet. */
export type CheckedFile = {
  name: string;
  fingerprint: string;
  /** When the same file was imported before, or null. */
  importedAt: string | null;
  /** The file was saved after this check, perhaps by a try that seemed to fail. */
  isSavedSince?: boolean;
  ready: ReadyRow[];
  problems: RowProblem[];
  skipped: Skipped;
};

type Step =
  | { name: "choose" }
  | { name: "check"; file: CheckedFile }
  | { name: "done"; file: CheckedFile; purchaseIds: string[] };

/** Sends JSON, and sends people who aren't signed in any more to sign in. */
const post = async (path: string, body: object): Promise<Response> => {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.status === 401
    ? openFresh(`/sign-in?${new URLSearchParams({ next: importHref })}`)
    : response;
};

/** Reads a file here in the browser, then has the server find its cards. */
const checkFile = async (file: File): Promise<CheckedFile | string> => {
  const { contents, fingerprint } = await openFile(file);
  if (contents.error !== undefined) return contents.error;
  const { rows, problems, skipped } = contents;
  if (rows.length > MOST_IMPORT_ROWS) {
    return `This file has ${rows.length.toLocaleString("en-US")} One Piece cards. Split it into files of ${MOST_IMPORT_ROWS.toLocaleString("en-US")} rows or fewer.`;
  }

  const response = await post("/api/v1/imports/preview", {
    fingerprint,
    rows: rows.map(({ row, cardNumber, name, printing, set }) => ({
      row,
      cardNumber,
      name,
      printing,
      set,
    })),
  });
  if (!response.ok) throw new Error(`The preview answered ${response.status}`);
  const preview = (await response.json()) as ImportPreview;

  const printings = new Map(preview.printings.map((card) => [card.id, card]));
  const matches = new Map(preview.rows.map((match) => [match.row, match]));
  const ready: ReadyRow[] = [];
  const unmatched: RowProblem[] = [];
  for (const details of rows) {
    const match = matches.get(details.row)!;
    if (match.reason === undefined) {
      const printing = printings.get(match.printingId)!;
      ready.push({ details, printing });
    } else {
      const { row, cardNumber, name } = details;
      unmatched.push({ row, cardNumber, name, reason: match.reason });
    }
  }

  return {
    name: file.name,
    fingerprint,
    importedAt: preview.importedAt,
    ready,
    problems: [...problems, ...unmatched].sort((a, b) => a.row - b.row),
    skipped,
  };
};

const saveImport = (file: CheckedFile) =>
  post("/api/v1/imports", {
    fingerprint: file.fingerprint,
    knownImportAt: file.importedAt,
    unmatchedRows: file.problems.length,
    skippedRows: totalSkipped(file.skipped),
    purchases: file.ready.map(({ printing, details }) => ({
      printingId: printing.id,
      quantity: details.quantity,
      costCents: details.costCents,
      purchasedOn: details.purchasedOn ?? localToday(),
      condition: details.condition,
    })),
  });

/** The three steps of an import: choose a file, check it, done. */
export const useImport = () => {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ name: "choose" });
  const [fileError, setFileError] = useState<string>();
  const [hasFailed, setHasFailed] = useState(false);
  const [isBusy, startWork] = useTransition();
  const shownStep = useRef(step);

  // Every step fills the page, so it starts at the top like a new page.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    window.scrollTo(0, 0);
    document.getElementById("content")?.focus({ preventScroll: true });
  }, [step]);

  const work = (run: () => Promise<void>) => {
    if (isBusy) return;
    setHasFailed(false);
    startWork(async () => {
      try {
        await run();
      } catch {
        setHasFailed(true);
      }
    });
  };

  return {
    step,
    fileError,
    hasFailed,
    isBusy,

    pick: (file: File | undefined) => {
      setHasFailed(false);
      setFileError(file && fileProblem(file));
    },

    check: (file: File | undefined) => {
      const problem = fileProblem(file);
      setFileError(problem);
      if (problem || !file) return;
      work(async () => {
        const checked = await checkFile(file);
        if (typeof checked === "string") setFileError(checked);
        else setStep({ name: "check", file: checked });
      });
    },

    save: (file: CheckedFile) =>
      work(async () => {
        const response = await saveImport(file);
        if (response.status === 409) {
          // Saved in the meantime, in another window or by a lost request.
          const { importedAt } = (await response.json()) as {
            importedAt: string;
          };
          const saved = { ...file, importedAt, isSavedSince: true };
          setStep({ name: "check", file: saved });
          return;
        }
        if (!response.ok) {
          throw new Error(`The import answered ${response.status}`);
        }
        const { purchaseIds } = (await response.json()) as {
          purchaseIds: string[];
        };
        setStep({ name: "done", file, purchaseIds });
        router.refresh(); // Other pages may still hold the old collection.
      }),

    startOver: () => {
      setHasFailed(false);
      setFileError(undefined);
      setStep({ name: "choose" });
    },
  };
};
