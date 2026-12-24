import { useRef } from "react";
import { Field } from "../account/fields";
import { Notice } from "../account/notice";
import { useIsReady } from "../account/use-is-ready";
import { Box, BoxHeading } from "../box";
import { Button, ButtonRow, DownloadLink } from "../button";
import { PageHeader } from "../page-header";
import { templateHref } from "./hrefs";

type ChooseFileProps = {
  error?: string;
  hasFailed: boolean;
  isBusy: boolean;
  onPick: (file: File | undefined) => void;
  onCheck: (file: File | undefined) => void;
};

export const ChooseFile = ({
  error,
  hasFailed,
  isBusy,
  onPick,
  onCheck,
}: ChooseFileProps) => {
  const isReady = useIsReady();
  const form = useRef<HTMLFormElement>(null);

  const check = () => {
    const input = form.current?.querySelector<HTMLInputElement>("[name=file]");
    onCheck(input?.files?.[0]);
  };

  return (
    <>
      <PageHeader
        title="Import a CSV"
        text="Bring in a list you already keep. You’ll see what matched before anything is saved."
      />
      <div className="page-width grid gap-4.5 pt-5 md:gap-7 md:pt-7.5">
        <Box>
          <form
            ref={form}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              check();
            }}
            className="grid gap-5"
          >
            {hasFailed && (
              <Notice
                isProblem
                title="That didn’t work"
                text="Nothing was saved. Check your connection and try again."
              />
            )}
            <Field
              label="Your CSV file"
              name="file"
              type="file"
              accept=".csv"
              disabled={!isReady}
              onChange={(event) => onPick(event.currentTarget.files?.[0])}
              error={error}
            />
            <ButtonRow>
              <Button type="submit" disabled={!isReady || isBusy}>
                {isBusy ? "Checking…" : "Check this file"}
              </Button>
            </ButtonRow>
          </form>
        </Box>
        <div className="grid items-start gap-4.5 md:grid-cols-2 md:gap-7">
          <Box>
            <BoxHeading>From Collectr</BoxHeading>
            <p>
              Export your portfolio in Collectr, then choose that file here.
              Collectr offers exports on its paid plan.
            </p>
          </Box>
          <Box>
            <BoxHeading>From your own list</BoxHeading>
            <p>
              Fill in our template: card number, printing, copies, Cost per copy
              and date. Leave the Cost or date empty if you don’t know it.
            </p>
            <ButtonRow>
              <DownloadLink variant="secondary" href={templateHref}>
                Download the template
              </DownloadLink>
            </ButtonRow>
          </Box>
        </div>
      </div>
    </>
  );
};
