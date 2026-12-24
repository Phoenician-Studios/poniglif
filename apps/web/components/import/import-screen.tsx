"use client";

import { CheckImport } from "./check-import";
import { ChooseFile } from "./choose-file";
import { ImportDone } from "./import-done";
import { useImport } from "./use-import";

/** Brings in a CSV file. The file stays in the browser until it's checked. */
export const ImportScreen = () => {
  const { step, fileError, hasFailed, isBusy, pick, check, save, startOver } =
    useImport();

  switch (step.name) {
    case "choose":
      return (
        <ChooseFile
          error={fileError}
          hasFailed={hasFailed}
          isBusy={isBusy}
          onPick={pick}
          onCheck={check}
        />
      );
    case "check":
      return (
        <CheckImport
          file={step.file}
          hasFailed={hasFailed}
          isBusy={isBusy}
          onImport={() => save(step.file)}
          onStartOver={startOver}
        />
      );
    case "done":
      return <ImportDone file={step.file} purchaseIds={step.purchaseIds} />;
  }
};
