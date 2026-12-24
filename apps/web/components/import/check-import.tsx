import { formatDate } from "@poniglif/core";
import type { ReactNode } from "react";
import { Notice } from "../account/notice";
import { TextButton } from "../account/text-link";
import { Box, BoxHeading } from "../box";
import { Button, ButtonLink, ButtonRow } from "../button";
import { PageHeader } from "../page-header";
import { localDay } from "../purchases/use-purchase-form";
import { ProblemRows, ReadyRows } from "./import-rows";
import type { CheckedFile } from "./use-import";
import { rowsText, skippedText, totalSkipped } from "./wording";

type CountProps = {
  total: number;
  isGood?: boolean;
  children: ReactNode;
};

const Count = ({ total, isGood, children }: CountProps) => (
  <li
    className={`animate-rise rounded-[20px] px-3 py-3.5 text-[15px] leading-tight font-semibold md:rounded-[26px] md:px-6 md:py-5 md:text-base ${isGood ? "bg-gain" : "bg-surface"}`}
  >
    <span className="display block text-[27px] min-[346px]:text-[32px] md:text-[46px]">
      {total.toLocaleString("en-US")}
    </span>{" "}
    {children}
  </li>
);

type CheckImportProps = {
  file: CheckedFile;
  hasFailed: boolean;
  isBusy: boolean;
  onImport: () => void;
  onStartOver: () => void;
};

/** What we found in the file, before anything is saved. */
export const CheckImport = ({
  file: { name, importedAt, isSavedSince, ready, problems, skipped },
  hasFailed,
  isBusy,
  onImport,
  onStartOver,
}: CheckImportProps) => {
  const skippedRows = totalSkipped(skipped);
  const canImport = ready.length > 0;
  const importText = importedAt
    ? "Import again"
    : `Import ${rowsText(ready.length)}`;

  return (
    <>
      <PageHeader
        title="Check your import"
        text={
          isSavedSince
            ? `This is what we found in ${name}.`
            : `Nothing is saved yet. This is what we found in ${name}.`
        }
      />
      <div className="page-width grid gap-4.5 pt-5 wrap-anywhere md:gap-7 md:pt-7.5">
        {importedAt && canImport && (
          <p role="status" className="rounded-[22px] bg-loss px-5.5 py-4.5">
            <strong className="font-extrabold">
              {isSavedSince
                ? "These cards are already saved."
                : `You imported this file on ${formatDate(localDay(new Date(importedAt)))}.`}
            </strong>{" "}
            Importing it again adds these copies a second time.
          </p>
        )}
        <ul aria-label="Summary" className="grid grid-cols-3 gap-2 md:gap-4.5">
          <Count total={ready.length} isGood>
            {ready.length === 1 ? "row ready" : "rows ready"}
          </Count>
          <Count total={problems.length}>
            {problems.length === 1 ? "row needs a fix" : "rows need a fix"}
          </Count>
          <Count total={skippedRows}>
            {skippedRows === 1 ? "row skipped" : "rows skipped"}
          </Count>
        </ul>
        {problems.length > 0 && (
          <Box>
            <div>
              <BoxHeading>Need a fix</BoxHeading>
              <p className="mt-2 text-ink-muted">
                These won’t be imported. Correct them in your file, or add the
                cards by hand.
              </p>
              <ProblemRows problems={problems} />
            </div>
          </Box>
        )}
        {canImport && (
          <Box>
            <div>
              <BoxHeading>Ready to import</BoxHeading>
              <p className="mt-2 text-ink-muted">
                Each row matches exactly one printing.
              </p>
              <ReadyRows rows={ready} />
            </div>
          </Box>
        )}
        {skippedRows > 0 && (
          <p>
            <strong className="font-extrabold">Skipped:</strong>{" "}
            {skippedText(skipped)}. Poniglif tracks English, ungraded One Piece
            cards.
          </p>
        )}
        {hasFailed && (
          <Notice
            isProblem
            title="That didn’t work"
            text="We can’t tell whether your cards were saved. Check your connection and try again. If they were, you’ll get a warning first."
          />
        )}
        <ButtonRow>
          {canImport ? (
            <Button onClick={onImport} disabled={isBusy}>
              {isBusy ? "Importing…" : importText}
            </Button>
          ) : (
            <Button onClick={onStartOver}>Choose another file</Button>
          )}
          <ButtonLink variant="secondary" href="/collection">
            Cancel
          </ButtonLink>
        </ButtonRow>
        {canImport && (
          <div>
            <TextButton onClick={onStartOver} disabled={isBusy}>
              Choose another file
            </TextButton>
          </div>
        )}
      </div>
    </>
  );
};
